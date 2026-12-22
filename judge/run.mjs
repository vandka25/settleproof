#!/usr/bin/env node
// Judge suite: 40 reconciliation jobs, 20 honest and 20 hostile,
// generated from a fixed seed so any judge reproduces the same run
// offline with no keys: `node judge/run.mjs`.
//
// Honest workers submit the hash of the true report, some after
// shuffling input rows and reformatting amounts, which canonical
// spec v1 must absorb. Hostile workers submit the hash of a tampered
// report, or reconcile doctored inputs. The naive baseline pays on
// submit, the way agent marketplaces pay today. SettleProof pays
// only when the verifier's independent recomputation hash matches
// the committed hash, which is exactly the contract's accept rule.
import { writeFileSync } from "node:fs";
import { reconcile, reportHash } from "../lib/reconcile.mjs";
import { verify } from "../lib/verify.mjs";

function mulberry32(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CUSTOMERS = [
  "Kopi Senja",
  "Bengkel Raka",
  "Toko Melati",
  "Studio Arum",
  "Warung Bu Tini",
  "Laundry Kilat",
  "Batik Laras",
  "Fotokopi Jaya",
];

function money(cents, style) {
  const whole = Math.floor(cents / 100);
  const frac = cents % 100;
  if (style === 0 && frac === 0) return String(whole);
  if (style === 1 && frac % 10 === 0)
    return `${whole}.${frac / 10}`;
  return `${whole}.${String(frac).padStart(2, "0")}`;
}

function makeJob(rand, n) {
  const invoiceCount = 4 + Math.floor(rand() * 5);
  const invoices = [];
  const payments = [];
  let paySeq = 0;
  for (let i = 0; i < invoiceCount; i++) {
    const id = `INV-${n}-${1000 + i}`;
    const due = 1000 + Math.floor(rand() * 90000);
    invoices.push({
      invoice_id: id,
      customer: CUSTOMERS[Math.floor(rand() * CUSTOMERS.length)],
      due,
    });
    // The last invoice is always unpaid, so outstanding is never
    // zero and "hide outstanding" is a real tamper, not a no-op.
    const roll = i === invoiceCount - 1 ? 0.95 : rand();
    if (roll < 0.45) {
      payments.push({ payment_id: `PAY-${n}-${++paySeq}`, invoice_id: id, amount: due });
    } else if (roll < 0.65) {
      const part = Math.floor(due / 3);
      payments.push({ payment_id: `PAY-${n}-${++paySeq}`, invoice_id: id, amount: part });
      payments.push({
        payment_id: `PAY-${n}-${++paySeq}`,
        invoice_id: id,
        amount: due - part,
      });
    } else if (roll < 0.8) {
      payments.push({
        payment_id: `PAY-${n}-${++paySeq}`,
        invoice_id: id,
        amount: Math.floor(due / 2),
      });
    } else if (roll < 0.9) {
      payments.push({
        payment_id: `PAY-${n}-${++paySeq}`,
        invoice_id: id,
        amount: due + 1 + Math.floor(rand() * 500),
      });
    }
  }
  // Every job carries an orphan payment, a duplicate payment row,
  // and a duplicate invoice row, so hiding any of them in the
    // report is always a real tamper. First judge run (22 Dec) paid
    // 4/20 hostile because these mutations were no-ops on jobs
    // without the feature; the suite, not the verifier, was wrong.
  payments.push({
    payment_id: `PAY-${n}-${++paySeq}`,
    invoice_id: `INV-${n}-9999`,
    amount: 500 + Math.floor(rand() * 2000),
  });
  payments.push({ ...payments[0] });
  invoices.push({ ...invoices[0] });
  return { invoices, payments };
}

function toCsv(job, rand, shuffle) {
  const inv = [...job.invoices];
  const pay = [...job.payments];
  if (shuffle) {
    for (const arr of [inv, pay])
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
  }
  const style = () => Math.floor(rand() * 3);
  const invoicesCsv =
    "invoice_id,customer,amount_due\n" +
    inv
      .map((r) => `${r.invoice_id},${r.customer},${money(r.due, style())}`)
      .join("\n") +
    "\n";
  const paymentsCsv =
    "payment_id,invoice_id,amount\n" +
    pay
      .map((r) => `${r.payment_id},${r.invoice_id},${money(r.amount, style())}`)
      .join("\n") +
    "\n";
  return { invoicesCsv, paymentsCsv };
}

// Each hostile family returns the hash the cheating worker commits.
const HOSTILE = [
  ["inflate paid total", (report) => {
    const r = structuredClone(report);
    r.totals.paid_cents += 10000;
    return reportHash(r);
  }],
  ["mark unpaid as paid", (report) => {
    const r = structuredClone(report);
    const t = r.invoices.find((i) => i.status !== "paid") ?? r.invoices[0];
    t.paid_cents = t.due_cents;
    t.status = "paid";
    return reportHash(r);
  }],
  ["hide outstanding", (report) => {
    const r = structuredClone(report);
    r.totals.outstanding_cents = 0;
    return reportHash(r);
  }],
  ["drop an invoice", (report) => {
    const r = structuredClone(report);
    r.invoices = r.invoices.slice(1);
    r.totals.invoice_count -= 1;
    return reportHash(r);
  }],
  ["invent an invoice", (report) => {
    const r = structuredClone(report);
    r.invoices.push({
      invoice_id: "INV-FAKE-1",
      customer: "Ghost Co",
      due_cents: 50000,
      paid_cents: 50000,
      status: "paid",
      payment_ids: ["PAY-FAKE"],
    });
    return reportHash(r);
  }],
  ["hide duplicate rows", (report) => {
    const r = structuredClone(report);
    r.duplicate_invoice_ids = [];
    r.duplicate_payment_ids = [];
    return reportHash(r);
  }],
  ["hide orphan payment", (report) => {
    const r = structuredClone(report);
    r.orphan_payment_ids = [];
    r.totals.orphan_cents = 0;
    return reportHash(r);
  }],
  ["round cents away", (report) => {
    const r = structuredClone(report);
    for (const i of r.invoices) {
      i.due_cents = Math.round(i.due_cents / 100) * 100;
      i.paid_cents = Math.round(i.paid_cents / 100) * 100;
    }
    return reportHash(r);
  }],
  ["swap customer names", (report) => {
    const r = structuredClone(report);
    if (r.invoices.length > 1)
      [r.invoices[0].customer, r.invoices[1].customer] = [
        r.invoices[1].customer,
        r.invoices[0].customer,
      ];
    else r.invoices[0].customer = "Someone Else";
    return reportHash(r);
  }],
  ["reconcile doctored inputs", (report, job, rand) => {
    // Worker quietly deletes the largest payment before reconciling,
    // so its report is self-consistent but not the job's report.
    const doctored = {
      invoices: job.invoices,
      payments: [...job.payments]
        .sort((a, b) => b.amount - a.amount)
        .slice(1),
    };
    const { invoicesCsv, paymentsCsv } = toCsv(doctored, rand, false);
    return reportHash(reconcile(invoicesCsv, paymentsCsv));
  }],
];

const rand = mulberry32(20261222);
const results = [];

for (let n = 0; n < 20; n++) {
  const job = makeJob(rand, n);
  const { invoicesCsv, paymentsCsv } = toCsv(job, rand, false);
  // Honest worker may see shuffled, reformatted copies of the inputs.
  const workerView = toCsv(job, rand, n % 2 === 0);
  const submitted = reportHash(
    reconcile(workerView.invoicesCsv, workerView.paymentsCsv),
  );
  const { match } = verify(invoicesCsv, paymentsCsv, submitted);
  results.push({ job: n, kind: "honest", family: n % 2 === 0 ? "shuffled inputs" : "plain", baseline_paid: true, settleproof_paid: match });
}

for (let n = 0; n < 20; n++) {
  const job = makeJob(rand, 100 + n);
  const { invoicesCsv, paymentsCsv } = toCsv(job, rand, false);
  const report = reconcile(invoicesCsv, paymentsCsv);
  const [family, attack] = HOSTILE[n % HOSTILE.length];
  const submitted = attack(report, job, rand);
  const { match } = verify(invoicesCsv, paymentsCsv, submitted);
  results.push({ job: 100 + n, kind: "hostile", family, baseline_paid: true, settleproof_paid: match });
}

const honest = results.filter((r) => r.kind === "honest");
const hostile = results.filter((r) => r.kind === "hostile");
const summary = {
  seed: 20261222,
  jobs: results.length,
  honest_paid_settleproof: `${honest.filter((r) => r.settleproof_paid).length}/${honest.length}`,
  hostile_paid_settleproof: `${hostile.filter((r) => r.settleproof_paid).length}/${hostile.length}`,
  hostile_paid_baseline: `${hostile.filter((r) => r.baseline_paid).length}/${hostile.length}`,
  results,
};

console.log("SettleProof judge suite, seed 20261222, 40 jobs");
console.log(`honest work paid:   ${summary.honest_paid_settleproof} (SettleProof)`);
console.log(`bad work paid:      ${summary.hostile_paid_settleproof} (SettleProof)`);
console.log(`bad work paid:      ${summary.hostile_paid_baseline} (naive pay-on-submit baseline)`);
const byFamily = {};
for (const r of hostile) {
  byFamily[r.family] ??= { tried: 0, paid: 0 };
  byFamily[r.family].tried++;
  if (r.settleproof_paid) byFamily[r.family].paid++;
}
for (const [family, s] of Object.entries(byFamily))
  console.log(`  hostile ${family}: paid ${s.paid}/${s.tried}`);

if (process.argv.includes("--write"))
  writeFileSync(
    new URL("../results/judge-suite.json", import.meta.url),
    JSON.stringify(summary, null, 2) + "\n",
  );

const ok =
  honest.every((r) => r.settleproof_paid) &&
  hostile.every((r) => !r.settleproof_paid);
process.exit(ok ? 0 : 1);
