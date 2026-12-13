use super::*;
use soroban_sdk::testutils::{Address as _, Ledger};

#[test]
fn escrow_claim_and_refund() {
    let env = Env::default();
    env.mock_all_auths();
    let creator = Address::generate(&env);
    let recipient = Address::generate(&env);
    let stranger = Address::generate(&env);
    let asset = env.register_stellar_asset_contract_v2(creator.clone()).address();
    let token = token::Client::new(&env, &asset);
    token::StellarAssetClient::new(&env, &asset).mint(&creator, &100);
    let id = env.register_contract(None, StellarTimeCapsule);
    let client = StellarTimeCapsuleClient::new(&env, &id);
    env.ledger().with_mut(|l| l.timestamp = 100);
    let title = String::from_str(&env, "Gift");
    let message = String::from_str(&env, "Hello");
    let a = client.create_capsule(&creator, &recipient, &asset, &40, &200, &title, &message);
    let b = client.create_capsule(&creator, &recipient, &asset, &10, &200, &title, &message);
    assert_eq!(token.balance(&id), 50);
    assert_eq!(token.balance(&creator), 50);
    assert!(client.try_open_capsule(&a, &recipient).is_err());
    assert!(client.try_cancel_capsule(&b, &stranger).is_err());
    client.cancel_capsule(&b, &creator);
    assert_eq!(token.balance(&creator), 60);
    assert!(client.try_cancel_capsule(&b, &creator).is_err());
    env.ledger().with_mut(|l| l.timestamp = 200);
    assert!(client.try_cancel_capsule(&a, &creator).is_err());
    assert!(client.try_open_capsule(&a, &stranger).is_err());
    client.open_capsule(&a, &recipient);
    assert_eq!(token.balance(&recipient), 40);
    assert_eq!(token.balance(&id), 0);
    assert!(client.try_open_capsule(&a, &recipient).is_err());
}
