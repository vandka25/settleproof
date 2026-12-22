#!/usr/bin/env node
// Verifier: recompute the report from the job inputs with an
// independent implementation and compare against the hash the worker
// committed on chain. Exit 0 on MATCH, 2 on MISMATCH.
// Usage: node agent/verifier.mjs invoices.csv payments.csv <report_hash>
import { readFileSync } from "node:fs";
import { verify } from "../lib/verify.mjs";

const [invoicesPath, paymentsPath, submittedHash] = process.argv.slice(2);
if (!invoicesPath || !paymentsPath || !submittedHash) {
  console.error(
    "usage: node agent/verifier.mjs <invoices.csv> <payments.csv> <report_hash>",
  );
  process.exit(64);
}
const { match, expectedHash } = verify(
  readFileSync(invoicesPath, "utf8"),
  readFileSync(paymentsPath, "utf8"),
  submittedHash.trim().toLowerCase(),
);
console.log(match ? "MATCH" : "MISMATCH");
console.log(`expected_hash ${expectedHash}`);
console.log(`submitted_hash ${submittedHash.trim().toLowerCase()}`);
process.exit(match ? 0 : 2);
