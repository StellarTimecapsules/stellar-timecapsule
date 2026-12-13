# Soroban escrow upgrade

The new contract uses a token contract Address rather than an asset code string. Creating a capsule escrows the amount; only the recipient can claim at or after unlock, and only the creator can refund before unlock. Messages stored on-chain are public, not secret.

This change targets a fresh testnet deployment, not an in-place upgrade of existing state. Amounts are integers in the token's smallest units. Use trusted standard Stellar asset contracts only.

## Verification

Run `cargo test --manifest-path contracts/Cargo.toml` from the repository root. Review the token balance assertions and negative cases before deploying.

The frontend and backend remain local demo flows; they are not connected to this contract yet. No deployment or testnet transaction is claimed. Before any real-fund usage, address storage TTL extension/restoration, contract security review, and wallet integration. Tests added in this branch have not been independently executed at authoring time.
