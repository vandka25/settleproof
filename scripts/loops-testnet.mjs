#!/usr/bin/env node
// Run the three settlement loops on Stellar testnet against the
// deployed escrow and read every result back from chain:
//   A honest work: create, worker submits true report hash,
//     verifier recomputes, accept pays the worker.
//   B bad work: create, worker submits a tampered report hash,
//     verifier recomputation mismatches, simulated accept fails
//     with HashMismatch, reject refunds the client.
//   C missed deadline: create with a near deadline, nobody submits,
//     anyone refunds the client after the deadline ledger.
// Testnet only, Friendbot funds, no real money. Secrets come from
// the local Stellar CLI identities and are never printed.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import {
  Address,
  Asset,
  Contract,
  Keypair,
  Networks,
  TransactionBuilder,
  nativeToScVal,
  rpc,
  scValToNative,
} from "@stellar/stellar-sdk";
import { reconcile, reportHash } from "../lib/reconcile.mjs";
import { verify } from "../lib/verify.mjs";

const RPC_URL = "https://soroban-testnet.stellar.org";
const HORIZON = "https://horizon-testnet.stellar.org";
const PASSPHRASE = Networks.TESTNET;
const deployment = JSON.parse(
  readFileSync(new URL("../deployments/testnet.json", import.meta.url), "utf8"),
);
const CONTRACT_ID = deployment.contractId;
const TOKEN_ID = Asset.native().contractId(PASSPHRASE);
const escrow = new Contract(CONTRACT_ID);
const server = new rpc.Server(RPC_URL);

function identity(name) {
  const secret = execFileSync(
    new URL("../tools/stellar", import.meta.url).pathname,
    ["keys", "secret", name],
    { encoding: "utf8" },
  ).trim();
  return Keypair.fromSecret(secret);
}
const client = identity("settleproof-client");
const worker = identity("settleproof-worker");
const verifier = identity("settleproof-verifier");

async function nativeBalance(publicKey) {
  const res = await fetch(`${HORIZON}/accounts/${publicKey}`);
  if (!res.ok) throw new Error(`horizon balance ${res.status}`);
  const body = await res.json();
  return body.balances.find((b) => b.asset_type === "native").balance;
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

async function sendAndWait(tx, signer, label) {
  const prepared = await server.prepareTransaction(tx);
  prepared.sign(signer);
  const sent = await server.sendTransaction(prepared);
  if (sent.status === "ERROR")
    throw new Error(`${label} send failed: ${JSON.stringify(sent.errorResult)}`);
  let result = await server.getTransaction(sent.hash);
  for (let i = 0; i < 90 && result.status === "NOT_FOUND"; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    result = await server.getTransaction(sent.hash);
  }
  if (result.status !== "SUCCESS")
    throw new Error(`${label} tx ${sent.hash} ended ${result.status}`);
  console.error(`${label}: ${sent.hash}`);
  return { hash: sent.hash, result };
}

async function simulate(source, operation) {
  const tx = await buildTx(source, operation);
  return server.simulateTransaction(tx);
}

async function readJob(jobId) {
  const sim = await simulate(
    client,
    escrow.call("get_job", nativeToScVal(BigInt(jobId), { type: "u64" })),
  );
  if (rpc.Api.isSimulationError(sim))
    throw new Error(`get_job ${jobId} failed: ${sim.error}`);
  const job = scValToNative(sim.result.retval);
  return {
    status: job.status,
    statusName: ["Open", "Submitted", "Paid", "Refunded"][job.status],
    amountStroops: job.amount.toString(),
    rejectReason: job.reject_reason,
    reportHash: job.report_hash
      ? Buffer.from(job.report_hash).toString("hex")
      : null,
  };
}

const invoicesCsv = readFileSync(
  new URL("../examples/invoices.csv", import.meta.url),
  "utf8",
);
const paymentsCsv = readFileSync(
  new URL("../examples/payments.csv", import.meta.url),
  "utf8",
);
const trueReport = reconcile(invoicesCsv, paymentsCsv);
const trueHash = reportHash(trueReport);
const specHash = createHash("sha256")
  .update(
    JSON.stringify({
      job: "invoice-reconciliation",
      version: 1,
      invoicesSha256: createHash("sha256").update(invoicesCsv).digest("hex"),
      paymentsSha256: createHash("sha256").update(paymentsCsv).digest("hex"),
    }),
  )
  .digest();

async function createJob(amountStroops, deadlineLedger, label) {
  const { hash, result } = await sendAndWait(
    await buildTx(
      client,
      escrow.call(
        "create_job",
        new Address(client.publicKey()).toScVal(),
        new Address(worker.publicKey()).toScVal(),
        new Address(verifier.publicKey()).toScVal(),
        new Address(TOKEN_ID).toScVal(),
        nativeToScVal(amountStroops, { type: "i128" }),
        nativeToScVal(specHash, { type: "bytes" }),
        nativeToScVal(deadlineLedger, { type: "u32" }),
      ),
    ),
    client,
    label,
  );
  return { tx: hash, jobId: Number(scValToNative(result.returnValue)) };
}

const evidence = {
  network: "stellar-testnet",
  contractId: CONTRACT_ID,
  explorer: deployment.explorer,
  trueReportHash: trueHash,
  loops: {},
};

const balancesBefore = {
  client: await nativeBalance(client.publicKey()),
  worker: await nativeBalance(worker.publicKey()),
  verifier: await nativeBalance(verifier.publicKey()),
};

// Loop A: honest work is paid.
{
  const latest = await server.getLatestLedger();
  const { tx: createTx, jobId } = await createJob(
    50_000_000n,
    latest.sequence + 1000,
    "A create_job 5 XLM",
  );
  const submit = await sendAndWait(
    await buildTx(
      worker,
      escrow.call(
        "submit_result",
        new Address(worker.publicKey()).toScVal(),
        nativeToScVal(BigInt(jobId), { type: "u64" }),
        nativeToScVal(Buffer.from(trueHash, "hex"), { type: "bytes" }),
      ),
    ),
    worker,
    "A submit_result true hash",
  );
  const decision = verify(invoicesCsv, paymentsCsv, trueHash);
  if (!decision.match) throw new Error("verifier should match honest work");
  const accept = await sendAndWait(
    await buildTx(
      verifier,
      escrow.call(
        "accept",
        new Address(verifier.publicKey()).toScVal(),
        nativeToScVal(BigInt(jobId), { type: "u64" }),
        nativeToScVal(Buffer.from(decision.expectedHash, "hex"), {
          type: "bytes",
        }),
      ),
    ),
    verifier,
    "A accept pays worker",
  );
  evidence.loops.honestPaid = {
    jobId,
    amountXlm: "5",
    createTx,
    submitTx: submit.hash,
    acceptTx: accept.hash,
    verifierDecision: "MATCH",
    readBack: await readJob(jobId),
  };
}

// Loop B: bad work cannot be paid, reject refunds the client.
{
  const tampered = structuredClone(trueReport);
  tampered.totals.paid_cents += 10000;
  tampered.totals.outstanding_cents = 0;
  const tamperedHash = reportHash(tampered);
  const latest = await server.getLatestLedger();
  const { tx: createTx, jobId } = await createJob(
    40_000_000n,
    latest.sequence + 1000,
    "B create_job 4 XLM",
  );
  const submit = await sendAndWait(
    await buildTx(
      worker,
      escrow.call(
        "submit_result",
        new Address(worker.publicKey()).toScVal(),
        nativeToScVal(BigInt(jobId), { type: "u64" }),
        nativeToScVal(Buffer.from(tamperedHash, "hex"), { type: "bytes" }),
      ),
    ),
    worker,
    "B submit_result tampered hash",
  );
  const decision = verify(invoicesCsv, paymentsCsv, tamperedHash);
  if (decision.match) throw new Error("verifier should reject tampered work");
  // Prove payment is impossible: simulating accept with the true
  // recomputed hash must fail on chain rules, HashMismatch.
  const sim = await simulate(
    verifier,
    escrow.call(
      "accept",
      new Address(verifier.publicKey()).toScVal(),
      nativeToScVal(BigInt(jobId), { type: "u64" }),
      nativeToScVal(Buffer.from(decision.expectedHash, "hex"), {
        type: "bytes",
      }),
    ),
  );
  const acceptSimulation = rpc.Api.isSimulationError(sim)
    ? `failed as required: ${sim.error.split("\n")[0]}`
    : "UNEXPECTEDLY SUCCEEDED";
  if (!rpc.Api.isSimulationError(sim))
    throw new Error("accept of tampered work simulated successfully");
  const reject = await sendAndWait(
    await buildTx(
      verifier,
      escrow.call(
        "reject",
        new Address(verifier.publicKey()).toScVal(),
        nativeToScVal(BigInt(jobId), { type: "u64" }),
        nativeToScVal(1, { type: "u32" }),
      ),
    ),
    verifier,
    "B reject refunds client",
  );
  evidence.loops.badWorkRejected = {
    jobId,
    amountXlm: "4",
    createTx,
    submitTx: submit.hash,
    tamperedHash,
    verifierDecision: "MISMATCH",
    acceptSimulation,
    rejectTx: reject.hash,
    rejectReason: 1,
    readBack: await readJob(jobId),
  };
}

// Loop C: missed deadline, anyone refunds.
{
  const latest = await server.getLatestLedger();
  const deadlineLedger = latest.sequence + 3;
  const { tx: createTx, jobId } = await createJob(
    30_000_000n,
    deadlineLedger,
    "C create_job 3 XLM short deadline",
  );
  let now = (await server.getLatestLedger()).sequence;
  while (now <= deadlineLedger) {
    await new Promise((r) => setTimeout(r, 3000));
    now = (await server.getLatestLedger()).sequence;
    console.error(`C waiting for deadline ${deadlineLedger}, ledger ${now}`);
  }
  // Signed by the verifier acting as "anyone": refund_expired has
  // no privileged caller in the contract.
  const refund = await sendAndWait(
    await buildTx(verifier, escrow.call("refund_expired", nativeToScVal(BigInt(jobId), { type: "u64" }))),
    verifier,
    "C refund_expired",
  );
  evidence.loops.deadlineRefund = {
    jobId,
    amountXlm: "3",
    deadlineLedger,
    createTx,
    refundTx: refund.hash,
    readBack: await readJob(jobId),
  };
}

evidence.balances = {
  before: balancesBefore,
  after: {
    client: await nativeBalance(client.publicKey()),
    worker: await nativeBalance(worker.publicKey()),
    verifier: await nativeBalance(verifier.publicKey()),
  },
  note: "Native XLM balances from Horizon testnet. Deltas include transaction fees paid by each signer.",
};
evidence.ranAt = new Date().toISOString();

writeFileSync(
  new URL("../deployments/loops-testnet.json", import.meta.url),
  JSON.stringify(evidence, null, 2) + "\n",
);
console.log(JSON.stringify(evidence, null, 2));
