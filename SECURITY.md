# Security model

SettleProof is testnet software built for a hackathon. This file
states who trusts whom, what is enforced where, and what is not
protected. Nothing here is an audit and no external review has
happened.

## Who trusts whom

- The client trusts the escrow contract to hold funds and release
  them only under its rules, and trusts the verifier address it
  chose at job creation to recompute honestly.
- The worker trusts the contract to pay on a hash match and to
  refund paths not being usable to steal its payment after a correct
  submission inside the deadline and verify window.
- Nobody trusts the worker's report. The worker commits only a
  SHA-256 hash; payment requires the verifier's independently
  recomputed hash to equal it, checked by the contract itself
  (error 9, HashMismatch, observed on testnet job 2).
- No model names a recipient or an amount. Recipient, amount,
  verifier, and deadline are fixed in the job at creation; code
  decides settlement.

## Enforced by the contract

- Worker can never be its own verifier, rejected at creation.
- Positive amount, future deadline, known job ids, authorised
  callers on every mutating path (`require_auth`).
- Accept only from the verifier, only after submission, only with
  the matching hash. Settled jobs (Paid, Refunded) are terminal:
  no double pay, no pay after refund.
- Reject only from the verifier with a reason code, refunding the
  client. Deadline refund only after the deadline and verify
  window, callable by anyone, always to the client.
- 15 unit tests cover these paths including hostile cases:
  `cd contracts/settleproof-escrow && cargo test`.

## Enforced by the verifier

- A second, independent implementation of canonical spec v1
  (`lib/verify.mjs`) recomputes from the job inputs and compares
  hashes. It never reads the worker's report to decide.
- Canonicalisation absorbs row order, line endings, BOM, quoted
  fields, column order, and amount formatting, so honest formatting
  differences do not block payment. Duplicate rows, orphan payments,
  and per-invoice status are part of the hashed report, so hiding
  them changes the hash.
- Evidence: judge suite 0/20 bad work paid against a 20/20 naive
  baseline, blind run 0/20 with different seed and attacks. The
  blind run's first execution caught an honest-side canonicalisation
  defect (duplicate winner ordering); the failing record is kept in
  `results/blind-run-first.json` and the fix is commented in
  `lib/reconcile.mjs`.

## What is not protected

- Garbage inputs. The verifier proves the report matches the job
  inputs, not that the inputs are true. Internally consistent false
  invoices settle. Input provenance is the client's problem.
- A dishonest or compromised verifier. It can refuse to accept
  correct work (worker waits for deadline refund to the client) or
  reject with a reason. It cannot pay the wrong hash, pay itself,
  or change the amount or recipient; the contract blocks those.
- Collusion between client and verifier against the worker, and
  between worker and verifier against the client, are out of scope.
  Choose a verifier both sides accept.
- Key custody. Testnet keys in this project are throwaway Friendbot
  accounts. No secrets are in this repo. Mainnet use would need
  real key management that does not exist here.
- The token. Jobs settle in native XLM through its Stellar Asset
  Contract on testnet. The mainnet USDC path is not tested; trustline
  and issuer-freeze behaviour are unverified.
- Upgrades and admin. The deployed contract has no admin key and no
  upgrade path in its code, which also means bugs cannot be patched
  in place; a fix means a new deployment. Verify this in
  `contracts/settleproof-escrow/src/lib.rs` rather than trusting
  this sentence.
- Privacy. Job hashes, amounts, addresses, and deadlines are public
  on chain. Report contents are not, but anyone with the inputs can
  recompute them.
- Availability. If the verifier never acts, funds return to the
  client after the deadline and verify window; the worker is not
  paid for correct work in that path. That is a deliberate
  client-protecting default, stated plainly.

## Reporting

This is a hackathon repository. Open a GitHub issue on
vandka25/settleproof. Do not send real funds to any address in this
repo; everything here is testnet.
