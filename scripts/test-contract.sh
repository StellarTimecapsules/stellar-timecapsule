#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
# Older Soroban hosts use rand_core 0.6; dalek 3.0 uses an incompatible RNG trait.
# Resolve the known incompatible transitive version to the compatible 2.x release.
if [[ ! -f contracts/Cargo.lock ]]; then
  cargo generate-lockfile --manifest-path contracts/Cargo.toml
fi
if grep -A1 '^name = "ed25519-dalek"$' contracts/Cargo.lock | grep -q '^version = "3.0.0"$'; then
  cargo update --manifest-path contracts/Cargo.toml -p ed25519-dalek@3.0.0 --precise 2.2.0
fi
cargo test --locked --manifest-path contracts/Cargo.toml
