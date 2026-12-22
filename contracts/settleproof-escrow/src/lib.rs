#![no_std]

//! SettleProof escrow.
//!
//! A client locks payment for a narrow, checkable job (invoice
//! reconciliation). The worker agent submits a hash of its report.
//! An independent verifier recomputes the report off-chain from the
//! same inputs and only then calls `accept` with the hash it computed.
//! The contract pays the worker only if the two hashes match. A
//! mismatch, a rejection, or a missed deadline refunds the client.
//!
//! The contract never trusts the worker's claim, and the worker can
//! never be its own verifier.

use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype, token, Address, BytesN,
    Env,
};

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct JobCreated {
    #[topic]
    pub job_id: u64,
    pub client: Address,
    pub amount: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct ResultSubmitted {
    #[topic]
    pub job_id: u64,
    pub report_hash: BytesN<32>,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct WorkerPaid {
    #[topic]
    pub job_id: u64,
    pub worker: Address,
    pub amount: i128,
    pub report_hash: BytesN<32>,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct WorkRejected {
    #[topic]
    pub job_id: u64,
    pub reason: u32,
    pub amount: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct JobExpired {
    #[topic]
    pub job_id: u64,
    pub amount: i128,
}

/// Ledgers the verifier gets after the submit deadline before anyone
/// may refund a submitted-but-unverified job. About one day at the
/// usual five second ledger close time.
const VERIFY_WINDOW_LEDGERS: u32 = 17_280;
const TTL_THRESHOLD: u32 = 17_280;
const TTL_EXTEND_TO: u32 = 518_400;

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum Error {
    AmountNotPositive = 1,
    DeadlineInPast = 2,
    WorkerIsVerifier = 3,
    JobNotFound = 4,
    WrongStatus = 5,
    NotWorker = 6,
    NotVerifier = 7,
    DeadlinePassed = 8,
    HashMismatch = 9,
    NotExpired = 10,
}

#[contracttype]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
pub enum Status {
    Open = 0,
    Submitted = 1,
    Paid = 2,
    Refunded = 3,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Job {
    pub client: Address,
    pub worker: Address,
    pub verifier: Address,
    pub token: Address,
    pub amount: i128,
    pub spec_hash: BytesN<32>,
    pub report_hash: Option<BytesN<32>>,
    pub deadline_ledger: u32,
    pub status: Status,
    pub reject_reason: u32,
}

#[contracttype]
#[derive(Clone)]
enum DataKey {
    NextId,
    Job(u64),
}

#[contract]
pub struct SettleProofEscrow;

#[contractimpl]
impl SettleProofEscrow {
    /// Lock `amount` of `token` for `worker`, payable only after
    /// `verifier` accepts a report whose hash matches its own
    /// recomputation. Returns the job id.
    pub fn create_job(
        env: Env,
        client: Address,
        worker: Address,
        verifier: Address,
        token: Address,
        amount: i128,
        spec_hash: BytesN<32>,
        deadline_ledger: u32,
    ) -> Result<u64, Error> {
        client.require_auth();
        if amount <= 0 {
            return Err(Error::AmountNotPositive);
        }
        if deadline_ledger <= env.ledger().sequence() {
            return Err(Error::DeadlineInPast);
        }
        if worker == verifier {
            return Err(Error::WorkerIsVerifier);
        }

        let id: u64 = env
            .storage()
            .instance()
            .get(&DataKey::NextId)
            .unwrap_or(0);
        let job = Job {
            client: client.clone(),
            worker,
            verifier,
            token: token.clone(),
            amount,
            spec_hash,
            report_hash: None,
            deadline_ledger,
            status: Status::Open,
            reject_reason: 0,
        };

        token::Client::new(&env, &token).transfer(
            &client,
            &env.current_contract_address(),
            &amount,
        );

        env.storage().persistent().set(&DataKey::Job(id), &job);
        env.storage()
            .persistent()
            .extend_ttl(&DataKey::Job(id), TTL_THRESHOLD, TTL_EXTEND_TO);
        env.storage().instance().set(&DataKey::NextId, &(id + 1));
        env.storage()
            .instance()
            .extend_ttl(TTL_THRESHOLD, TTL_EXTEND_TO);

        JobCreated {
            job_id: id,
            client,
            amount,
        }
        .publish(&env);
        Ok(id)
    }

    /// Worker commits the hash of its finished report. The report
    /// itself stays off-chain; the hash is the commitment the
    /// verifier checks against.
    pub fn submit_result(
        env: Env,
        worker: Address,
        job_id: u64,
        report_hash: BytesN<32>,
    ) -> Result<(), Error> {
        worker.require_auth();
        let mut job = Self::load(&env, job_id)?;
        if job.worker != worker {
            return Err(Error::NotWorker);
        }
        if job.status != Status::Open {
            return Err(Error::WrongStatus);
        }
        if env.ledger().sequence() > job.deadline_ledger {
            return Err(Error::DeadlinePassed);
        }
        job.report_hash = Some(report_hash.clone());
        job.status = Status::Submitted;
        Self::save(&env, job_id, &job);
        ResultSubmitted {
            job_id,
            report_hash,
        }
        .publish(&env);
        Ok(())
    }

    /// Verifier pays the worker, but only by presenting the hash it
    /// computed independently. If the worker's committed hash differs,
    /// this call fails and no money moves.
    pub fn accept(
        env: Env,
        verifier: Address,
        job_id: u64,
        expected_report_hash: BytesN<32>,
    ) -> Result<(), Error> {
        verifier.require_auth();
        let mut job = Self::load(&env, job_id)?;
        if job.verifier != verifier {
            return Err(Error::NotVerifier);
        }
        if job.status != Status::Submitted {
            return Err(Error::WrongStatus);
        }
        if job.report_hash.as_ref() != Some(&expected_report_hash) {
            return Err(Error::HashMismatch);
        }
        job.status = Status::Paid;
        Self::save(&env, job_id, &job);
        token::Client::new(&env, &job.token).transfer(
            &env.current_contract_address(),
            &job.worker,
            &job.amount,
        );
        WorkerPaid {
            job_id,
            worker: job.worker,
            amount: job.amount,
            report_hash: expected_report_hash,
        }
        .publish(&env);
        Ok(())
    }

    /// Verifier rejects the submitted work with a reason code and the
    /// client is refunded in full.
    pub fn reject(
        env: Env,
        verifier: Address,
        job_id: u64,
        reason: u32,
    ) -> Result<(), Error> {
        verifier.require_auth();
        let mut job = Self::load(&env, job_id)?;
        if job.verifier != verifier {
            return Err(Error::NotVerifier);
        }
        if job.status != Status::Submitted {
            return Err(Error::WrongStatus);
        }
        job.status = Status::Refunded;
        job.reject_reason = reason;
        Self::save(&env, job_id, &job);
        token::Client::new(&env, &job.token).transfer(
            &env.current_contract_address(),
            &job.client,
            &job.amount,
        );
        WorkRejected {
            job_id,
            reason,
            amount: job.amount,
        }
        .publish(&env);
        Ok(())
    }

    /// Anyone may refund the client once the worker missed the submit
    /// deadline, or the verifier stayed silent past the verify
    /// window. Funds are never locked forever.
    pub fn refund_expired(env: Env, job_id: u64) -> Result<(), Error> {
        let mut job = Self::load(&env, job_id)?;
        let now = env.ledger().sequence();
        let expired = match job.status {
            Status::Open => now > job.deadline_ledger,
            Status::Submitted => {
                now > job.deadline_ledger.saturating_add(VERIFY_WINDOW_LEDGERS)
            }
            _ => return Err(Error::WrongStatus),
        };
        if !expired {
            return Err(Error::NotExpired);
        }
        job.status = Status::Refunded;
        Self::save(&env, job_id, &job);
        token::Client::new(&env, &job.token).transfer(
            &env.current_contract_address(),
            &job.client,
            &job.amount,
        );
        JobExpired {
            job_id,
            amount: job.amount,
        }
        .publish(&env);
        Ok(())
    }

    pub fn get_job(env: Env, job_id: u64) -> Result<Job, Error> {
        Self::load(&env, job_id)
    }

    pub fn job_count(env: Env) -> u64 {
        env.storage()
            .instance()
            .get(&DataKey::NextId)
            .unwrap_or(0)
    }
}

impl SettleProofEscrow {
    fn load(env: &Env, job_id: u64) -> Result<Job, Error> {
        env.storage()
            .persistent()
            .get(&DataKey::Job(job_id))
            .ok_or(Error::JobNotFound)
    }

    fn save(env: &Env, job_id: u64, job: &Job) {
        env.storage().persistent().set(&DataKey::Job(job_id), job);
        env.storage()
            .persistent()
            .extend_ttl(&DataKey::Job(job_id), TTL_THRESHOLD, TTL_EXTEND_TO);
    }
}

#[cfg(test)]
mod test;
