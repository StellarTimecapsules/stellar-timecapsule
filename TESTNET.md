# Stellar TimeCapsule: experimental testnet interface

The original dashboard and API are still local demos. This separate interface submits real **testnet** transactions through Freighter and reads contract state through Stellar RPC. No live deployment, security audit or verified adoption is claimed. Use only test XLM.

## Run

Install stable Rust, Stellar CLI, Node.js 22 and Freighter. Create a fresh testnet-only named identity:

```bash
stellar keys generate stellar-timecapsule-test --network testnet --fund
bash scripts/deploy-testnet.sh stellar-timecapsule-test
cd testnet
npm install
npm run dev
```

The script runs contract tests, compiles WASM and deploys to testnet. Enter the returned contract ID in the UI; optionally set VITE_CONTRACT_ID in testnet/.env.local. Connect a funded Freighter testnet account. Amounts are in stroops (10,000,000 = 1 XLM); dates are UTC. Verify successful transactions by hash. Do not automatically retry an unknown transaction.

Create a capsule, then claim with the recipient after unlock or refund with the creator before unlock. On-chain messages are public.

## Outstanding limitations

These changes require successful CI, manual wallet testing and a verified testnet deployment before any appeal. Contracts are unaudited. Storage TTL maintenance and archived state restoration must be handled before long-term use. Only trusted standard token contracts should be used. Never commit private keys. Record actual contract ID, commit and successful transaction hashes only after verification.
