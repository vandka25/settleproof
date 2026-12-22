# AGENTS.md

SettleProof: escrowed agent work on Stellar, paid only after a
deterministic verifier proves the result.

- Contract: `contracts/settleproof-escrow` (Soroban, soroban-sdk 30.1.0).
- Test: `cd contracts/settleproof-escrow && cargo test`.
- Build Wasm: `stellar contract build` (Stellar CLI 30.1.0).
- Network: Stellar testnet only. Friendbot funds test accounts.
  No mainnet, no real funds, no secrets in this repo.
- Deployment record: `deployments/testnet.json` (contract ID and
  transaction hashes, all public testnet data).
- Honesty rule: if something is mocked or unfinished, the README says
  so. Numbers come from real runs only.
