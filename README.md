# SettleProof

An agent worker is paid only after its work is proven correct by an
independent deterministic verifier, and the proof is locked on Stellar.

The job is invoice reconciliation for small businesses and freelancers:
two files in (invoices, payments), one report out (paid, unpaid,
duplicated, totals). The result can be recomputed exactly, so payment
never has to trust the worker's claim.

## How it works

1. A client creates a job on the escrow contract, locking the payment,
   the hash of the job specification, the worker address, the verifier
   address, and a deadline ledger.
2. The worker agent finds open jobs, does the reconciliation, and
   submits the hash of its report before the deadline.
3. The verifier recomputes the report from the same inputs and calls
   `accept` with the hash it computed. The contract pays the worker
   only if the two hashes match.
4. A mismatch is rejected with a reason code and the client is
   refunded. A missed deadline can be refunded by anyone. The worker
   can never be its own verifier, and the model never names a
   recipient or an amount: code decides.

## Status

Day 1 of the Stellar Hacks: Full Orbit build window (22 Dec 2026).
The escrow contract is written, unit tested (6 tests), and deployed
to Stellar testnet:

- Contract: `CBY4G7DDQL6WZUT5USXHGJXH3XFT2W2W5QSCFQQ2Z6EOHBKZAT36WUOS`
- First job created, 10 testnet XLM locked, read back from chain as
  Open: tx `8822fd69e1ae8290531d2228ed6c7c4383aacc694fba7f359289dff1a8aaef19`
- Full record: `deployments/testnet.json`

The agent and verifier CLI and the 40-job judge suite (20 honest, 20
hostile) are next; the headline target is bad work paid 0 of 20
against a naive pay-on-submit baseline paying 20 of 20, reproduced by
one keyless command. Nothing here is on mainnet, and the mainnet USDC
path is not tested yet. We say so plainly rather than implying
otherwise.

## How to run

Contract tests (Rust, no keys, no network beyond crates.io):

```sh
cd contracts/settleproof-escrow
cargo test
```

Build the contract Wasm:

```sh
stellar contract build
```

Testnet deployment and the one-command judge run are documented here
as they land during the build window.

## AI disclosure

This project is built with an AI coding assistant under human
direction. Every claim in this README is checked against a run we can
repeat before submission.

## Licence

MIT
