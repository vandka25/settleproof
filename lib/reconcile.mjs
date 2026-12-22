// Worker-side invoice reconciliation. Deterministic and canonical:
// the same logical inputs always produce byte-identical report JSON,
// regardless of row order, line endings, or amount formatting
// ("100", "100.0" and "100.00" are the same 10000 cents).
//
// Canonical spec v1:
// - invoices.csv columns: invoice_id, customer, amount_due
// - payments.csv columns: payment_id, invoice_id, amount
// - Column order in the file does not matter. A UTF-8 BOM, CRLF line
//   endings, quoted fields, and surrounding whitespace are accepted.
// - Amounts are decimal strings with at most two fraction digits,
//   converted to integer cents. Negative or malformed amounts throw.
// - Duplicate invoice_id / payment_id rows: rows are sorted by their
//   full canonical content and only the first counts; the rest are
//   listed under duplicates. Input order never decides the winner.
// - Payments naming an unknown invoice are orphans, never applied.
// - Status per invoice: paid (exact), overpaid, partial, unpaid.
// - The report hash is SHA-256 of the canonical JSON (object keys
//   sorted recursively, arrays in spec order) plus a trailing "\n".
import { createHash } from "node:crypto";

export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  const src = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = false;
      } else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (c !== "\r") field += c;
  }
  if (field !== "" || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((v) => v.trim() !== ""));
}

function table(text, columns, label) {
  const rows = parseCsv(text);
  if (!rows.length) throw new Error(`${label}: empty file`);
  const header = rows[0].map((h) => h.trim());
  const idx = columns.map((c) => {
    const i = header.indexOf(c);
    if (i < 0) throw new Error(`${label}: missing column ${c}`);
    return i;
  });
  return rows.slice(1).map((r, n) => {
    const out = {};
    columns.forEach((c, k) => {
      out[c] = (r[idx[k]] ?? "").trim();
    });
    if (columns.some((c) => out[c] === ""))
      throw new Error(`${label}: empty field on data row ${n + 1}`);
    return out;
  });
}

export function toCents(value, label) {
  const m = /^(\d+)(?:\.(\d{1,2}))?$/.exec(value.trim());
  if (!m) throw new Error(`${label}: bad amount ${JSON.stringify(value)}`);
  return Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0"));
}

function dedupe(rows, key, sortKey) {
  const sorted = [...rows].sort((a, b) =>
    sortKey(a) < sortKey(b) ? -1 : sortKey(a) > sortKey(b) ? 1 : 0,
  );
  const kept = [];
  const duplicates = [];
  const seen = new Set();
  for (const r of sorted) {
    if (seen.has(r[key])) duplicates.push(r[key]);
    else {
      seen.add(r[key]);
      kept.push(r);
    }
  }
  return { kept, duplicates: duplicates.sort() };
}

export function reconcile(invoicesText, paymentsText) {
  const rawInvoices = table(
    invoicesText,
    ["invoice_id", "customer", "amount_due"],
    "invoices",
  ).map((r) => ({
    invoice_id: r.invoice_id,
    customer: r.customer,
    due_cents: toCents(r.amount_due, "invoices"),
  }));
  const rawPayments = table(
    paymentsText,
    ["payment_id", "invoice_id", "amount"],
    "payments",
  ).map((r) => ({
    payment_id: r.payment_id,
    invoice_id: r.invoice_id,
    amount_cents: toCents(r.amount, "payments"),
  }));

  // Amounts are zero-padded in sort keys so ordering is numeric, not
  // lexicographic ("900" must sort before "1000"). Blind run 22 Dec
  // caught honest jobs failing 5/20 here: worker and verifier picked
  // different duplicate winners. See results/blind-run-first.json.
  const pad = (n) => String(n).padStart(16, "0");
  const inv = dedupe(
    rawInvoices,
    "invoice_id",
    (r) => `${r.invoice_id}\0${r.customer}\0${pad(r.due_cents)}`,
  );
  const pay = dedupe(
    rawPayments,
    "payment_id",
    (r) => `${r.payment_id}\0${r.invoice_id}\0${pad(r.amount_cents)}`,
  );

  const known = new Set(inv.kept.map((r) => r.invoice_id));
  const orphans = pay.kept
    .filter((p) => !known.has(p.invoice_id))
    .map((p) => p.payment_id)
    .sort();

  const invoices = inv.kept
    .map((r) => {
      const mine = pay.kept
        .filter((p) => p.invoice_id === r.invoice_id)
        .sort((a, b) => (a.payment_id < b.payment_id ? -1 : 1));
      const paid = mine.reduce((s, p) => s + p.amount_cents, 0);
      const status =
        paid === r.due_cents
          ? "paid"
          : paid > r.due_cents
            ? "overpaid"
            : paid > 0
              ? "partial"
              : "unpaid";
      return {
        invoice_id: r.invoice_id,
        customer: r.customer,
        due_cents: r.due_cents,
        paid_cents: paid,
        status,
        payment_ids: mine.map((p) => p.payment_id),
      };
    })
    .sort((a, b) => (a.invoice_id < b.invoice_id ? -1 : 1));

  const totals = {
    due_cents: invoices.reduce((s, r) => s + r.due_cents, 0),
    paid_cents: invoices.reduce((s, r) => s + r.paid_cents, 0),
    outstanding_cents: invoices.reduce(
      (s, r) => s + Math.max(r.due_cents - r.paid_cents, 0),
      0,
    ),
    overpaid_cents: invoices.reduce(
      (s, r) => s + Math.max(r.paid_cents - r.due_cents, 0),
      0,
    ),
    orphan_cents: pay.kept
      .filter((p) => !known.has(p.invoice_id))
      .reduce((s, p) => s + p.amount_cents, 0),
    invoice_count: invoices.length,
    payment_count: pay.kept.length,
  };

  return {
    version: 1,
    invoices,
    duplicate_invoice_ids: inv.duplicates,
    duplicate_payment_ids: pay.duplicates,
    orphan_payment_ids: orphans,
    totals,
  };
}

export function canonicalJson(value) {
  if (Array.isArray(value))
    return `[${value.map(canonicalJson).join(",")}]`;
  if (value && typeof value === "object")
    return `{${Object.keys(value)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${canonicalJson(value[k])}`)
      .join(",")}}`;
  return JSON.stringify(value);
}

export function reportHash(report) {
  return createHash("sha256")
    .update(canonicalJson(report) + "\n")
    .digest("hex");
}
