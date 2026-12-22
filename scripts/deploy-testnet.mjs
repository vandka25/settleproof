// Deploy the SettleProof escrow to Stellar testnet and create the
// first real job. Testnet only, Friendbot funds, no real money.
//
// Identities come from the Stellar CLI identity files created with
// `stellar keys generate <name> --fund --network testnet`. Secrets
// stay in those files and are never printed or committed.
import { createHash, randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import {
  Address,
  Asset,
  Contract,
  Keypair,
  Networks,
  Operation,
  TransactionBuilder,
  nativeToScVal,
  rpc,
  scValToNative,
} from "@stellar/stellar-sdk";

const RPC_URL = "https://soroban-testnet.stellar.org";
const PASSPHRASE = Networks.TESTNET;
const WASM_PATH =
  "contracts/settleproof-escrow/target/wasm32v1-none/release/settleproof_escrow.wasm";

function identity(name) {
  // Seed-phrase identities: pass the secret through the environment,
  // e.g. SETTLEPROOF_CLIENT_SECRET=$(stellar keys secret settleproof-client)
  const envName = `SETTLEPROOF_${name.replace("settleproof-", "").toUpperCase()}_SECRET`;
  if (process.env[envName]) return Keypair.fromSecret(process.env[envName]);
  const toml = readFileSync(
    join(homedir(), ".config/stellar/identity", `${name}.toml`),
    "utf8",
  );
  const secret = toml.match(/secret_key\s*=\s*"([^"]+)"/)?.[1];
  if (!secret) {
    throw new Error(
      `identity ${name} has no secret_key; set ${envName} from ` +
        `\`stellar keys secret ${name}\``,
    );
  }
  return Keypair.fromSecret(secret);
}

const server = new rpc.Server(RPC_URL);

async function sendAndWait(tx, signer) {
  const prepared = await server.prepareTransaction(tx);
  prepared.sign(signer);
  const sent = await server.sendTransaction(prepared);
  if (sent.status === "ERROR") {
    throw new Error(`send failed: ${JSON.stringify(sent.errorResult)}`);
  }
  let result = await server.getTransaction(sent.hash);
  for (let i = 0; i < 60 && result.status === "NOT_FOUND"; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    result = await server.getTransaction(sent.hash);
  }
  if (result.status !== "SUCCESS") {
    throw new Error(`tx ${sent.hash} ended ${result.status}`);
  }
  return { hash: sent.hash, result };
}

async function buildTx(source, operation) {
  const account = await server.getAccount(source.publicKey());
  return new TransactionBuilder(account, {
    fee: "1000000",
    networkPassphrase: PASSPHRASE,
  })
    .addOperation(operation)
    .setTimeout(120)
    .build();
}

const client = identity("settleproof-client");
const worker = identity("settleproof-worker");
const verifier = identity("settleproof-verifier");

// 1. Upload the Wasm.
const wasm = readFileSync(WASM_PATH);
const upload = await sendAndWait(
  await buildTx(client, Operation.uploadContractWasm({ wasm })),
  client,
);
console.error(`wasm uploaded ${upload.hash}`);
const wasmHash = scValToNative(upload.result.returnValue);

// 2. Create the contract instance.
const create = await sendAndWait(
  await buildTx(
    client,
    Operation.createCustomContract({
      address: new Address(client.publicKey()),
      wasmHash,
      salt: randomBytes(32),
    }),
  ),
  client,
);
console.error(`contract created ${create.hash}`);
const contractId = scValToNative(create.result.returnValue);

// 3. Create the first job: 10 testnet XLM locked for the worker,
//    payable only after the verifier proves the report.
const spec = JSON.stringify({
  job: "invoice-reconciliation",
  version: 1,
  inputs: ["invoices.csv", "payments.csv"],
  report: ["paid", "unpaid", "duplicated", "totals"],
});
const specHash = createHash("sha256").update(spec).digest();
const latest = await server.getLatestLedger();
const deadlineLedger = latest.sequence + 17_280;
const tokenId = Asset.native().contractId(PASSPHRASE);
const amountStroops = 100_000_000n; // 10 XLM

const escrow = new Contract(contractId);
const createJob = await sendAndWait(
  await buildTx(
    client,
    escrow.call(
      "create_job",
      new Address(client.publicKey()).toScVal(),
      new Address(worker.publicKey()).toScVal(),
      new Address(verifier.publicKey()).toScVal(),
      new Address(tokenId).toScVal(),
      nativeToScVal(amountStroops, { type: "i128" }),
      nativeToScVal(specHash, { type: "bytes" }),
      nativeToScVal(deadlineLedger, { type: "u32" }),
    ),
  ),
  client,
);
console.error(`job created ${createJob.hash}`);
const jobId = scValToNative(createJob.result.returnValue);

// 4. Read the job back from chain.
const account = await server.getAccount(client.publicKey());
const readTx = new TransactionBuilder(account, {
  fee: "100000",
  networkPassphrase: PASSPHRASE,
})
  .addOperation(escrow.call("get_job", nativeToScVal(jobId, { type: "u64" })))
  .setTimeout(60)
  .build();
const sim = await server.simulateTransaction(readTx);
if (rpc.Api.isSimulationError(sim)) {
  throw new Error(`read-back failed: ${sim.error}`);
}
const job = scValToNative(sim.result.retval);

console.log(
  JSON.stringify(
    {
      network: "stellar-testnet",
      protocolVersion: 30,
      contractId,
      wasmHash: Buffer.from(wasmHash).toString("hex"),
      tokenId,
      client: client.publicKey(),
      worker: worker.publicKey(),
      verifier: verifier.publicKey(),
      uploadTx: upload.hash,
      deployTx: create.hash,
      firstJob: {
        id: jobId.toString(),
        createTx: createJob.hash,
        amountStroops: amountStroops.toString(),
        specHash: specHash.toString("hex"),
        deadlineLedger,
        readBack: {
          status: job.status,
          amount: job.amount.toString(),
          worker: job.worker,
          verifier: job.verifier,
        },
      },
      explorer: `https://stellar.expert/explorer/testnet/contract/${contractId}`,
    },
    null,
    2,
  ),
);
