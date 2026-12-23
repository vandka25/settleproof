# SettleProof

Small businesses pay agents to reconcile invoices and have no way to
know the result is right before the money moves. SettleProof locks
the payment in a Stellar escrow and releases it only after an
independent deterministic verifier recomputes the reconciliation and
proves the worker's report is exactly correct.

Measured on the judge suite in this repo, seed 20261222, 40 jobs:
honest work paid 20 of 20, bad work paid 0 of 20. A naive
pay-on-submit baseline, the way agent marketplaces pay today, paid
the same bad work 20 of 20. One keyless command reproduces it:

```sh
node judge/run.mjs
```

A blind run with a different seed and attack families the main suite
never used agrees: honest 20/20, bad work 0/20
(`node judge/blind.mjs`). Its first execution caught an honest-side
canonicalisation defect, duplicate-row winner ordering, failing
honest jobs 5/20; the failing record is kept in
`results/blind-run-first.json` and the fix is in `lib/reconcile.mjs`.

Proof page, no wallet, live Horizon status for the three testnet
loops: https://vandka25.github.io/settleproof/
Demo video, 78 seconds: the problem, the three testnet loops with
live Horizon status, then the judge and blind runs in a terminal:
`docs/demo.mp4`,
also at https://vandka25.github.io/settleproof/demo.mp4
Two-minute check: `JUDGE-GUIDE.md`. Threat model: `SECURITY.md`.

## How it works

1. A client creates a job on the escrow contract, locking the
   payment, the hash of the job specification, the worker address,
   the verifier address, and a deadline ledger.
2. The worker agent reconciles the invoices and payments files and
   submits the SHA-256 hash of its canonical report before the
   deadline (`agent/worker.mjs`).
3. The verifier recomputes the report from the same inputs with a
   second, independent implementation (`agent/verifier.mjs`) and
   calls `accept` with the hash it computed. The contract pays the
   worker only if the two hashes match.
4. A mismatch is rejected with a reason code and the client is
   refunded. A missed deadline can be refunded by anyone. The worker
   can never be its own verifier, and no model names a recipient or
   an amount: code decides.

Canonical spec v1 is documented at the top of `lib/reconcile.mjs`:
row order, line endings, and amount formatting (`100`, `100.0`,
`100.00`) do not change the report, duplicate invoice and payment
rows are flagged and counted once, payments to unknown invoices are
orphans, and every invoice ends paid, overpaid, partial, or unpaid
with integer-cent totals.

## Proof on Stellar testnet

Contract: `CBY4G7DDQL6WZUT5USXHGJXH3XFT2W2W5QSCFQQ2Z6EOHBKZAT36WUOS`
([explorer](https://stellar.expert/explorer/testnet/contract/CBY4G7DDQL6WZUT5USXHGJXH3XFT2W2W5QSCFQQ2Z6EOHBKZAT36WUOS))

All three settlement loops ran on testnet on 22 Dec 2026 and were
read back from chain. Full record with balances:
`deployments/loops-testnet.json`.

- Honest work paid. Job 1, 5 testnet XLM. Create
  `f09f73bdb3839ecee3e43fbac2b457e9b4f1526ded8dbc68297834069293af87`,
  submit `b54f6ea2645750f3043994e69befd9e4c39530ef1c1cf0e630d79ca496a0ddb0`,
  accept `b361ab2b8583b2874f1f142655d369ca837bfc6832a85470f83b8ce16411ac85`.
  Read back: status Paid, report hash
  `15dc8c07292585d6ae5794ed7b1fec38c3521ec818aa65d975ddcd3aeb2342f3`,
  the hash of reconciling `examples/invoices.csv` and
  `examples/payments.csv`.
- Bad work rejected. Job 2, 4 testnet XLM. The worker submitted the
  hash of a tampered report (paid total inflated, outstanding hidden).
  The verifier recomputation mismatched, a simulated `accept` failed
  on chain rules with contract error 9 (HashMismatch), and `reject`
  refunded the client:
  `2ea34e8944b6d1635a369464ecf34b0c5c8478ad1fdc0698cf98b114e07131c6`.
  Read back: status Refunded, reason 1.
- Missed deadline refunded. Job 3, 3 testnet XLM, nobody submitted.
  After the deadline ledger, `refund_expired` returned the escrow:
  `61fd5626bc9ef0968e99adf5fdb34b197dba2afdc71fc9461124d1d5e6721c07`.
  Read back: status Refunded.

Every transaction above is `successful=true` on Horizon testnet.

## How to run

Judge suite, offline, no keys (Node 20 or newer, no dependencies):

```sh
node judge/run.mjs
node judge/blind.mjs
```

Worker and verifier on the example job:

```sh
node agent/worker.mjs examples/invoices.csv examples/payments.csv
node agent/verifier.mjs examples/invoices.csv examples/payments.csv \
  15dc8c07292585d6ae5794ed7b1fec38c3521ec818aa65d975ddcd3aeb2342f3
# prints MATCH, exit 0. Any other hash prints MISMATCH, exit 2.
```

Contract tests, 15 tests including hostile cases (wrong hash,
double submit, double pay, worker as verifier, refund too early,
settled jobs are terminal):

```sh
cd contracts/settleproof-escrow
cargo test
```

## Honest limits

Testnet only. Nothing here is on mainnet, and the mainnet USDC path
is not tested yet. The verifier proves the report matches the job
inputs; it cannot prove the inputs themselves are true, so garbage
inputs that are internally consistent still settle. The worker and
verifier are CLIs driven by an operator today, not autonomous
agents discovering jobs on their own. The judge suite is generated
from a fixed seed in this repo, not a held-out set from the
organizers. We say so plainly rather than implying otherwise.

## AI disclosure

This project is built with an AI coding assistant under human
direction. Every claim in this README is checked against a run we
can repeat before submission.

## Licence

MIT
