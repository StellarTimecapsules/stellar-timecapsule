#![no_std]

use soroban_sdk::{contract, contractimpl, contracttype, symbol_short, token, Address, Env, String};

#[contracttype]
#[derive(Clone)]
pub struct Capsule {
    pub creator: Address,
    pub recipient: Address,
    pub asset: Address,
    pub amount: i128,
    pub unlock_at: u64,
    pub opened: bool,
    pub canceled: bool,
    pub title: String,
    pub message: String,
}

#[contracttype]
pub enum DataKey {
    NextId,
    Capsule(u64),
}

#[contract]
pub struct StellarTimeCapsule;

#[contractimpl]
impl StellarTimeCapsule {
    pub fn create_capsule(
        env: Env,
        creator: Address,
        recipient: Address,
        asset: Address,
        amount: i128,
        unlock_at: u64,
        title: String,
        message: String,
    ) -> u64 {
        creator.require_auth();
        assert!(amount > 0, "amount must be positive");
        assert!(unlock_at > env.ledger().timestamp(), "unlock must be in future");
        let next_id = env.storage().persistent().get(&DataKey::NextId)
            .unwrap_or(0_u64).checked_add(1).expect("id overflow");
        let capsule = Capsule {
            creator: creator.clone(), recipient, asset: asset.clone(), amount,
            unlock_at, opened: false, canceled: false, title, message,
        };
        env.storage().persistent().set(&DataKey::NextId, &next_id);
        touch(&env, &DataKey::NextId);
        env.storage().persistent().set(&DataKey::Capsule(next_id), &capsule);
        touch(&env, &DataKey::Capsule(next_id));
        token::Client::new(&env, &asset).transfer(&creator, &env.current_contract_address(), &amount);
        env.events().publish((symbol_short!("capsule"), symbol_short!("create")), next_id);
        next_id
    }

    pub fn open_capsule(env: Env, id: u64, recipient: Address) {
        recipient.require_auth();
        let mut capsule = read_capsule(&env, id);
        assert!(capsule.recipient == recipient, "recipient mismatch");
        assert!(!capsule.opened && !capsule.canceled, "capsule already settled");
        assert!(env.ledger().timestamp() >= capsule.unlock_at, "capsule still sealed");
        capsule.opened = true;
        env.storage().persistent().set(&DataKey::Capsule(id), &capsule);
        touch(&env, &DataKey::Capsule(id));
        token::Client::new(&env, &capsule.asset).transfer(
            &env.current_contract_address(), &recipient, &capsule.amount,
        );
        env.events().publish((symbol_short!("capsule"), symbol_short!("open")), id);
    }

    pub fn cancel_capsule(env: Env, id: u64, creator: Address) {
        creator.require_auth();
        let mut capsule = read_capsule(&env, id);
        assert!(capsule.creator == creator, "creator mismatch");
        assert!(!capsule.opened && !capsule.canceled, "capsule already settled");
        assert!(env.ledger().timestamp() < capsule.unlock_at, "unlock time reached");
        capsule.canceled = true;
        env.storage().persistent().set(&DataKey::Capsule(id), &capsule);
        touch(&env, &DataKey::Capsule(id));
        token::Client::new(&env, &capsule.asset).transfer(
            &env.current_contract_address(), &creator, &capsule.amount,
        );
        env.events().publish((symbol_short!("capsule"), symbol_short!("cancel")), id);
    }

    pub fn get_capsule(env: Env, id: u64) -> Capsule {
        read_capsule(&env, id)
    }
}

fn read_capsule(env: &Env, id: u64) -> Capsule {
    env.storage().persistent().get(&DataKey::Capsule(id)).expect("capsule not found")
}

#[cfg(test)]
mod test;

fn touch(env: &Env, key: &DataKey) {
    env.storage().persistent().extend_ttl(key, 10_000, 100_000);
    env.storage().instance().extend_ttl(10_000, 100_000);
}
