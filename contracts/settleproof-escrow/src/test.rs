use super::*;
use soroban_sdk::testutils::{Address as _, Ledger as _};
use soroban_sdk::{token, BytesN, Env};

struct Fixture {
    env: Env,
    client: Address,
    worker: Address,
    verifier: Address,
    token: Address,
    escrow: SettleProofEscrowClient<'static>,
}

fn setup() -> Fixture {
    let env = Env::default();
    env.mock_all_auths();
    env.ledger().set_sequence_number(1_000);

    let client = Address::generate(&env);
    let worker = Address::generate(&env);
    let verifier = Address::generate(&env);

    let sac = env.register_stellar_asset_contract_v2(client.clone());
    let token = sac.address();
    token::StellarAssetClient::new(&env, &token).mint(&client, &10_000);

    let escrow_id = env.register(SettleProofEscrow, ());
    let escrow = SettleProofEscrowClient::new(&env, &escrow_id);

    Fixture {
        env,
        client,
        worker,
        verifier,
        token,
        escrow,
    }
}

fn balance(f: &Fixture, who: &Address) -> i128 {
    token::Client::new(&f.env, &f.token).balance(who)
}

fn create(f: &Fixture, amount: i128) -> u64 {
    f.escrow.create_job(
        &f.client,
        &f.worker,
        &f.verifier,
        &f.token,
        &amount,
        &BytesN::from_array(&f.env, &[7u8; 32]),
        &2_000,
    )
}

#[test]
fn honest_work_is_paid() {
    let f = setup();
    let id = create(&f, 500);
    assert_eq!(balance(&f, &f.client), 9_500);

    let hash = BytesN::from_array(&f.env, &[1u8; 32]);
    f.escrow.submit_result(&f.worker, &id, &hash);
    f.escrow.accept(&f.verifier, &id, &hash);

    assert_eq!(balance(&f, &f.worker), 500);
    assert_eq!(f.escrow.get_job(&id).status, Status::Paid);
}

#[test]
fn wrong_hash_cannot_be_paid_then_reject_refunds() {
    let f = setup();
    let id = create(&f, 500);
    let claimed = BytesN::from_array(&f.env, &[2u8; 32]);
    let recomputed = BytesN::from_array(&f.env, &[3u8; 32]);
    f.escrow.submit_result(&f.worker, &id, &claimed);

    // The verifier presents the hash of the correct report. The
    // worker committed a different one, so payment is impossible.
    assert_eq!(
        f.escrow.try_accept(&f.verifier, &id, &recomputed),
        Err(Ok(Error::HashMismatch))
    );
    assert_eq!(balance(&f, &f.worker), 0);

    f.escrow.reject(&f.verifier, &id, &42);
    assert_eq!(balance(&f, &f.client), 10_000);
    let job = f.escrow.get_job(&id);
    assert_eq!(job.status, Status::Refunded);
    assert_eq!(job.reject_reason, 42);
}

#[test]
fn worker_cannot_verify_its_own_work() {
    let f = setup();
    assert_eq!(
        f.escrow.try_create_job(
            &f.client,
            &f.worker,
            &f.worker,
            &f.token,
            &500,
            &BytesN::from_array(&f.env, &[7u8; 32]),
            &2_000,
        ),
        Err(Ok(Error::WorkerIsVerifier))
    );

    let id = create(&f, 500);
    let hash = BytesN::from_array(&f.env, &[1u8; 32]);
    f.escrow.submit_result(&f.worker, &id, &hash);
    assert_eq!(
        f.escrow.try_accept(&f.worker, &id, &hash),
        Err(Ok(Error::NotVerifier))
    );
    assert_eq!(balance(&f, &f.worker), 0);
}

#[test]
fn late_submit_fails_and_anyone_refunds_after_deadline() {
    let f = setup();
    let id = create(&f, 500);
    f.env.ledger().set_sequence_number(2_001);

    let hash = BytesN::from_array(&f.env, &[1u8; 32]);
    assert_eq!(
        f.escrow.try_submit_result(&f.worker, &id, &hash),
        Err(Ok(Error::DeadlinePassed))
    );

    f.escrow.refund_expired(&id);
    assert_eq!(balance(&f, &f.client), 10_000);
    assert_eq!(f.escrow.get_job(&id).status, Status::Refunded);
}

#[test]
fn submitted_job_survives_verify_window_then_refunds() {
    let f = setup();
    let id = create(&f, 500);
    let hash = BytesN::from_array(&f.env, &[1u8; 32]);
    f.escrow.submit_result(&f.worker, &id, &hash);

    // Past the submit deadline but inside the verify window: the
    // verifier may still accept, and no refund is possible yet.
    f.env.ledger().set_sequence_number(2_001);
    assert_eq!(
        f.escrow.try_refund_expired(&id),
        Err(Ok(Error::NotExpired))
    );

    f.env
        .ledger()
        .set_sequence_number(2_000 + VERIFY_WINDOW_LEDGERS + 1);
    f.escrow.refund_expired(&id);
    assert_eq!(balance(&f, &f.client), 10_000);
}

#[test]
fn double_submit_and_double_pay_are_impossible() {
    let f = setup();
    let id = create(&f, 500);
    let hash = BytesN::from_array(&f.env, &[1u8; 32]);
    f.escrow.submit_result(&f.worker, &id, &hash);
    assert_eq!(
        f.escrow.try_submit_result(&f.worker, &id, &hash),
        Err(Ok(Error::WrongStatus))
    );
    f.escrow.accept(&f.verifier, &id, &hash);
    assert_eq!(
        f.escrow.try_accept(&f.verifier, &id, &hash),
        Err(Ok(Error::WrongStatus))
    );
    assert_eq!(balance(&f, &f.worker), 500);
}
