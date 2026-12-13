#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
identity="smoke-test"
# Disposable testnet identity only; do not print or export its secret.
stellar keys generate "$identity" --network testnet --fund
account=$(stellar keys address "$identity")
asset=$(cd testnet && node --input-type=module -e 'import {Asset, Networks} from "@stellar/stellar-sdk"; console.log(Asset.native().contractId(Networks.TESTNET))')
contract=$(stellar contract deploy --source "$identity" --network testnet --wasm "contracts/target/wasm32v1-none/release/stellar_timecapsule_contract.wasm")
[[ "$contract" =~ ^C[A-Z2-7]{55}$ ]]
echo "Testnet contract: $contract"
echo "Commit: $(git rev-parse HEAD)"
deadline=$(( $(date +%s) + 3600 ))
invoke() {
  stellar contract invoke --id "$contract" --source "$identity" --network testnet -- "$@"
}
id=$(invoke create_capsule --creator "$account" --recipient "$account" --asset "$asset" --amount 10000000 --unlock_at "$deadline" --title "Smoke test" --message "Public testnet message" | tr -d '"\r\n')
invoke get_capsule --id "$id"
invoke cancel_capsule --id "$id" --creator "$account"
invoke get_capsule --id "$id"
echo "Testnet lifecycle smoke commands completed for $contract"
