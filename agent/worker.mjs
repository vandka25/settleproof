#!/usr/bin/env node
// Worker agent: reconcile the job inputs and commit the report hash.
// Usage: node agent/worker.mjs invoices.csv payments.csv [report.json]
import { readFileSync, writeFileSync } from "node:fs";
import { canonicalJson, reconcile, reportHash } from "../lib/reconcile.mjs";

const [invoicesPath, paymentsPath, outPath] = process.argv.slice(2);
if (!invoicesPath || !paymentsPath) {
  console.error(
    "usage: node agent/worker.mjs <invoices.csv> <payments.csv> [report.json]",
  );
  process.exit(64);
}
const report = reconcile(
  readFileSync(invoicesPath, "utf8"),
  readFileSync(paymentsPath, "utf8"),
);
if (outPath) writeFileSync(outPath, canonicalJson(report) + "\n");
console.log(
  JSON.stringify(
    {
      report_hash: reportHash(report),
      invoices: report.totals.invoice_count,
      paid_cents: report.totals.paid_cents,
      outstanding_cents: report.totals.outstanding_cents,
    },
    null,
    2,
  ),
);
