#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ $# -ne 1 || ! "$1" =~ ^[A-Za-z0-9_-]+$ ]]; then echo "Usage: bash scripts/deploy-testnet.sh <testnet-identity>" >&2; exit 2; fi
rustup target add wasm32v1-none
cargo test --manifest-path contracts/Cargo.toml
cargo build --manifest-path contracts/Cargo.toml --release --target wasm32v1-none
stellar contract deploy --source "$1" --network testnet --wasm "contracts/target/wasm32v1-none/release/stellar_timecapsule_contract.wasm"
