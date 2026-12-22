# Judge guide, two minutes

Everything below is read-only or offline. No wallet, no keys, no
account. Node 20 or newer for the commands.

## Minute 1, the number

```sh
git clone https://github.com/vandka25/settleproof
cd settleproof
node judge/run.mjs
```

Expected output, seed 20261222, 40 jobs:

```text
honest work paid:   20/20 (SettleProof)
bad work paid:      0/20 (SettleProof)
bad work paid:      20/20 (naive pay-on-submit baseline)
```

Then the blind run, different seed and attack families the main
suite never used, including the honest-canonicalisation failure it
caught on its first run (record kept in
`results/blind-run-first.json`, fix in `lib/reconcile.mjs`):

```sh
node judge/blind.mjs
# honest work paid: 20/20
# bad work paid:    0/20
```

## Minute 2, the chain

Open the escrow contract on the testnet explorer:
https://stellar.expert/explorer/testnet/contract/CBY4G7DDQL6WZUT5USXHGJXH3XFT2W2W5QSCFQQ2Z6EOHBKZAT36WUOS

Three completed loops, each read back from chain
(`deployments/loops-testnet.json` has balances and every hash):

1. Honest work paid, job 1, 5 testnet XLM. Accept:
   https://stellar.expert/explorer/testnet/tx/b361ab2b8583b2874f1f142655d369ca837bfc6832a85470f83b8ce16411ac85
2. Bad work rejected, job 2, 4 testnet XLM refunded. A simulated
   accept failed with contract error 9 (HashMismatch) before the
   reject, so paying bad work was impossible on chain rules:
   https://stellar.expert/explorer/testnet/tx/2ea34e8944b6d1635a369464ecf34b0c5c8478ad1fdc0698cf98b114e07131c6
3. Missed deadline refunded, job 3, 3 testnet XLM:
   https://stellar.expert/explorer/testnet/tx/61fd5626bc9ef0968e99adf5fdb34b197dba2afdc71fc9461124d1d5e6721c07

The public proof page shows the same three loops with live Horizon
status and a transaction lookup, no wallet:
https://vandka25.github.io/settleproof/ (source `docs/index.html`).

## If you have five more minutes

```sh
node agent/worker.mjs examples/invoices.csv examples/payments.csv
node agent/verifier.mjs examples/invoices.csv examples/payments.csv \
  15dc8c07292585d6ae5794ed7b1fec38c3521ec818aa65d975ddcd3aeb2342f3
# MATCH, exit 0. Change one digit of the hash: MISMATCH, exit 2.

cd contracts/settleproof-escrow && cargo test
# 15 tests, including hostile double-pay, refund too early,
# worker as own verifier, settled jobs terminal.
```

Limits are stated plainly in the README and `SECURITY.md`: testnet
only, inputs can be garbage if internally consistent, CLIs are
operator-driven today.
