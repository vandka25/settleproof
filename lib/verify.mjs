// Verifier-side recomputation. Deliberately a second implementation
// of canonical spec v1 (see lib/reconcile.mjs): different CSV reader,
// different aggregation order, same canonical report and hash. The
// verifier never reads the worker's report to decide; it recomputes
// from the job inputs and compares hashes.
import { createHash } from "node:crypto";

function readRows(text) {
  const lines = text
    .replace(/^\uFEFF/, "")
    .split(/\r\n|\r|\n/)
    .filter((l) => l.trim() !== "");
  return lines.map((line) => {
    const cells = [];
    let cur = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (inQuotes && ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') inQuotes = !inQuotes;
      else if (ch === "," && !inQuotes) {
        cells.push(cur.trim());
        cur = "";
      } else cur += ch;
    }
    cells.push(cur.trim());
    return cells;
  });
}

function records(text, wanted, label) {
  const rows = readRows(text);
  if (!rows.length) throw new Error(`${label}: empty file`);
  const head = rows[0];
  const pos = wanted.map((w) => {
    const i = head.indexOf(w);
    if (i === -1) throw new Error(`${label}: missing column ${w}`);
    return i;
  });
  return rows.slice(1).map((cells, n) => {
    const rec = {};
    wanted.forEach((w, k) => {
      rec[w] = cells[pos[k]] ?? "";
      if (rec[w] === "")
        throw new Error(`${label}: empty field on data row ${n + 1}`);
    });
    return rec;
  });
}

function cents(raw, label) {
  const parts = raw.split(".");
  const ok =
    parts.length <= 2 &&
    /^\d+$/.test(parts[0]) &&
    (parts.length === 1 || /^\d{1,2}$/.test(parts[1]));
  if (!ok) throw new Error(`${label}: bad amount ${JSON.stringify(raw)}`);
  const frac = parts.length === 2 ? parts[1].padEnd(2, "0") : "00";
  return parseInt(parts[0], 10) * 100 + parseInt(frac, 10);
}

const by = (...keys) => (a, b) => {
  for (const k of keys) {
    if (a[k] < b[k]) return -1;
    if (a[k] > b[k]) return 1;
  }
  return 0;
};

export function recompute(invoicesText, paymentsText) {
  const invoiceRows = records(
    invoicesText,
    ["invoice_id", "customer", "amount_due"],
    "invoices",
  )
    .map((r) => ({
      invoice_id: r.invoice_id,
      customer: r.customer,
      due_cents: cents(r.amount_due, "invoices"),
    }))
    .sort(by("invoice_id", "customer", "due_cents"));
  const paymentRows = records(
    paymentsText,
    ["payment_id", "invoice_id", "amount"],
    "payments",
  )
    .map((r) => ({
      payment_id: r.payment_id,
      invoice_id: r.invoice_id,
      amount_cents: cents(r.amount, "payments"),
    }))
    .sort(by("payment_id", "invoice_id", "amount_cents"));

  const invoiceById = new Map();
  const duplicateInvoiceIds = [];
  for (const r of invoiceRows) {
    if (invoiceById.has(r.invoice_id)) duplicateInvoiceIds.push(r.invoice_id);
    else invoiceById.set(r.invoice_id, r);
  }
  const paymentById = new Map();
  const duplicatePaymentIds = [];
  for (const p of paymentRows) {
    if (paymentById.has(p.payment_id)) duplicatePaymentIds.push(p.payment_id);
    else paymentById.set(p.payment_id, p);
  }

  const paidByInvoice = new Map();
  const idsByInvoice = new Map();
  const orphanPaymentIds = [];
  let orphanCents = 0;
  for (const p of paymentById.values()) {
    if (!invoiceById.has(p.invoice_id)) {
      orphanPaymentIds.push(p.payment_id);
      orphanCents += p.amount_cents;
      continue;
    }
    paidByInvoice.set(
      p.invoice_id,
      (paidByInvoice.get(p.invoice_id) ?? 0) + p.amount_cents,
    );
    if (!idsByInvoice.has(p.invoice_id)) idsByInvoice.set(p.invoice_id, []);
    idsByInvoice.get(p.invoice_id).push(p.payment_id);
  }

  const invoices = [...invoiceById.values()]
    .sort(by("invoice_id"))
    .map((r) => {
      const paid = paidByInvoice.get(r.invoice_id) ?? 0;
      return {
        customer: r.customer,
        due_cents: r.due_cents,
        invoice_id: r.invoice_id,
        paid_cents: paid,
        payment_ids: (idsByInvoice.get(r.invoice_id) ?? []).sort(),
        status:
          paid === r.due_cents
            ? "paid"
            : paid > r.due_cents
              ? "overpaid"
              : paid > 0
                ? "partial"
                : "unpaid",
      };
    });

  const sum = (fn) => invoices.reduce((s, r) => s + fn(r), 0);
  return {
    duplicate_invoice_ids: duplicateInvoiceIds.sort(),
    duplicate_payment_ids: duplicatePaymentIds.sort(),
    invoices,
    orphan_payment_ids: orphanPaymentIds.sort(),
    totals: {
      due_cents: sum((r) => r.due_cents),
      invoice_count: invoices.length,
      orphan_cents: orphanCents,
      outstanding_cents: sum((r) => Math.max(r.due_cents - r.paid_cents, 0)),
      overpaid_cents: sum((r) => Math.max(r.paid_cents - r.due_cents, 0)),
      paid_cents: sum((r) => r.paid_cents),
      payment_count: paymentById.size,
    },
    version: 1,
  };
}

function stable(value) {
  if (Array.isArray(value)) return "[" + value.map(stable).join(",") + "]";
  if (value !== null && typeof value === "object") {
    return (
      "{" +
      Object.entries(value)
        .sort(([a], [b]) => (a < b ? -1 : 1))
        .map(([k, v]) => JSON.stringify(k) + ":" + stable(v))
        .join(",") +
      "}"
    );
  }
  return JSON.stringify(value);
}

export function hashOf(report) {
  return createHash("sha256")
    .update(stable(report) + "\n")
    .digest("hex");
}

// The verifier's whole decision: recompute, compare, nothing else.
export function verify(invoicesText, paymentsText, submittedHash) {
  const expectedHash = hashOf(recompute(invoicesText, paymentsText));
  return { match: expectedHash === submittedHash, expectedHash };
}
