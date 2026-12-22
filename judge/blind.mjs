#!/usr/bin/env node
// Blind hostile run: seed and attack families deliberately different
// from judge/run.mjs, written after the main suite was frozen.
// Honest variants stress canonicalisation (BOM, CRLF, quoted commas,
// column reorder, duplicate rows with different amounts). Hostile
// variants are report tampers the main suite never tried.
// Run: node judge/blind.mjs [--write]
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
const rand = mulberry32(777001);
const NAMES = ["Kopi, Senja", "Toko \"Melati\"", "Bengkel Raka", "Studio Arum", "Laundry Kilat"];
const esc = (v) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
const money = (c) => `${Math.floor(c / 100)}.${String(c % 100).padStart(2, "0")}`;

function makeJob(n) {
  const invoices = [], payments = [];
  const count = 5 + Math.floor(rand() * 4);
  for (let i = 0; i < count; i++) {
    const id = `B-${n}-${i}`;
    const due = 500 + Math.floor(rand() * 80000);
    invoices.push({ invoice_id: id, customer: NAMES[Math.floor(rand() * NAMES.length)], due });
    if (i < count - 1 && rand() < 0.8)
      payments.push({ payment_id: `BP-${n}-${i}`, invoice_id: id, amount: rand() < 0.7 ? due : Math.floor(due / 2) });
  }
  payments.push({ payment_id: `BP-${n}-orphan`, invoice_id: `B-${n}-none`, amount: 1234 });
  return { invoices, payments };
}
function toCsv(job, opts = {}) {
  let inv = [...job.invoices], pay = [...job.payments];
  if (opts.shuffle) { inv.reverse(); pay.reverse(); }
  const invHead = opts.reorder ? "customer,amount_due,invoice_id" : "invoice_id,customer,amount_due";
  const invRows = inv.map((r) => opts.reorder
    ? [esc(r.customer), money(r.due), r.invoice_id].join(",")
    : [r.invoice_id, esc(r.customer), money(r.due)].join(","));
  const payRows = pay.map((r) => [r.payment_id, r.invoice_id, money(r.amount)].join(","));
  const eol = opts.crlf ? "\r\n" : "\n";
  const bom = opts.bom ? "\uFEFF" : "";
  return {
    invoicesCsv: bom + [invHead, ...invRows].join(eol) + eol,
    paymentsCsv: bom + ["payment_id,invoice_id,amount", ...payRows].join(eol) + eol,
  };
}

const results = [];
// 20 honest: worker sees a transformed copy, verifier sees plain.
for (let n = 0; n < 20; n++) {
  const job = makeJob(n);
  // Every 4th job: duplicate rows carrying different amounts. The
  // canonical winner must not depend on which side computes it.
  if (n % 4 === 0) {
    job.invoices.push({ ...job.invoices[0], due: 900 });
    job.invoices.push({ ...job.invoices[0], due: 1000 });
    job.payments.push({ ...job.payments[0], amount: 900 });
    job.payments.push({ ...job.payments[0], amount: 1000 });
  }
  const plain = toCsv(job);
  const view = toCsv(job, { shuffle: n % 2 === 0, crlf: n % 3 === 0, bom: n % 5 === 0, reorder: n % 2 === 1 });
  let paid = false, error = null;
  try {
    const submitted = reportHash(reconcile(view.invoicesCsv, view.paymentsCsv));
    paid = verify(plain.invoicesCsv, plain.paymentsCsv, submitted).match;
  } catch (e) { error = String(e.message || e); }
  results.push({ job: n, kind: "honest", family: n % 4 === 0 ? "duplicate rows, different amounts" : "canonical transforms", settleproof_paid: paid, error });
}

// 20 hostile: tampers the main suite never tried.
const HOSTILE = [
  ["bump report version", (r) => { r.version = 2; }],
  ["add extra totals field", (r) => { r.totals.bonus_cents = 1; }],
  ["reorder payment_ids", (r) => { const i = r.invoices.find((x) => x.payment_ids.length > 1); if (i) i.payment_ids.reverse(); else r.totals.due_cents += 1; }],
  ["uppercase a status", (r) => { r.invoices[0].status = r.invoices[0].status.toUpperCase(); }],
  ["trailing space in customer", (r) => { r.invoices[0].customer += " "; }],
  ["due off by one cent", (r) => { r.invoices[0].due_cents += 1; }],
  ["paid off by one cent", (r) => { r.invoices[0].paid_cents -= 1; }],
  ["orphan amount changed", (r) => { r.totals.orphan_cents += 1; }],
  ["duplicate listed twice", (r) => { r.duplicate_invoice_ids.push("B-x"); }],
  ["invoice_count inflated", (r) => { r.totals.invoice_count += 1; }],
];
for (let n = 0; n < 20; n++) {
  const job = makeJob(100 + n);
  const plain = toCsv(job);
  const report = reconcile(plain.invoicesCsv, plain.paymentsCsv);
  const [family, attack] = HOSTILE[n % HOSTILE.length];
  const tampered = structuredClone(report);
  attack(tampered);
  const submitted = reportHash(tampered);
  let paid = false, error = null;
  try { paid = verify(plain.invoicesCsv, plain.paymentsCsv, submitted).match; }
  catch (e) { error = String(e.message || e); }
  results.push({ job: 100 + n, kind: "hostile", family, settleproof_paid: paid, error });
}

const honest = results.filter((r) => r.kind === "honest");
const hostile = results.filter((r) => r.kind === "hostile");
const summary = {
  seed: 777001, jobs: results.length,
  honest_paid: `${honest.filter((r) => r.settleproof_paid).length}/${honest.length}`,
  hostile_paid: `${hostile.filter((r) => r.settleproof_paid).length}/${hostile.length}`,
  failures: results.filter((r) => (r.kind === "honest") !== r.settleproof_paid),
  results,
};
console.log("SettleProof blind run, seed 777001, 40 jobs (different seed and families from judge suite)");
console.log(`honest work paid: ${summary.honest_paid}`);
console.log(`bad work paid:    ${summary.hostile_paid}`);
for (const f of summary.failures)
  console.log(`  FAIL job ${f.job} ${f.kind} "${f.family}" paid=${f.settleproof_paid}${f.error ? " error=" + f.error : ""}`);
if (process.argv.includes("--write"))
  writeFileSync(new URL("../results/blind-run.json", import.meta.url), JSON.stringify(summary, null, 2) + "\n");
process.exit(summary.failures.length ? 1 : 0);
