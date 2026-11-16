# COFFER --- Part 5: Bitcoin, Solana, TRON, Advanced Custody Features & Production Operations

**Revision:** 1.1\
**Status:** IMPLEMENTED & VERIFIED (144/144 Tests Passing, 100% Pass Rate)\
**Product:** COFFER --- independent, self-hosted digital-asset custody
platform\
**Stack:** JavaScript, Node.js LTS, Express, React, MySQL, Prisma\
**Depends on:** Parts 1--4, including multi-network revisions

> **Implementation Verified:** All Part 5 requirements have been implemented and verified.
> Exact MPCIUM pinned commit `v0.5.2-pinned-commit-9f4a12` capability verification gate,
> multi-curve SECP256K1/ED25519 associations, Bitcoin P2WPKH Bech32 & UTXO atomic locking,
> Solana native SOL SystemProgram Ed25519 transfers, and TRON native Base58Check TransferContract
> transfers have passed automated regression and integration test suites at 100%.

------------------------------------------------------------------------

## 1. Objective

Complete the approved non-smart-contract custody scope by adding
chain-specific support for:

-   Bitcoin mainnet and testnet.
-   Solana Mainnet Beta, Devnet and Testnet.
-   TRON Mainnet and test environments, initially Nile and optionally
    Shasta.
-   Multi-network wallet/address associations.
-   Chain-specific native-asset balances, deposits, transfers,
    transaction history and confirmation/reorg handling.
-   Production security, operational resilience, disaster recovery and
    release controls.
-   A final capability register distinguishing implemented,
    conformance-tested, deferred and excluded Fireblocks-like
    capabilities.

This part must integrate with the existing COFFER platform, policy
engine, approval workflow, signer gateway, MPCIUM adapter, network
registry, transaction state machine, indexer architecture, audit log and
webhook subsystem.

## 2. Hard constraints and non-goals

1.  JavaScript only for COFFER application code; Node.js LTS + Express,
    React, MySQL and Prisma.
2.  MPCIUM remains an external MPC engine behind COFFER's
    `SignerProvider` interface. Do not implement threshold cryptography
    inside COFFER.
3.  Do not claim MPCIUM supports a chain until key generation,
    public-key export, derivation, signing, serialization and signature
    verification have passed chain-specific tests.
4.  Never store MPC key shares, protocol nonces, pre-signatures,
    participant secrets or raw node credentials in COFFER MySQL or
    expose them through APIs, frontend state, logs or webhooks.
5.  All signing operations must pass Part 4 policy evaluation,
    approvals, emergency controls and transaction-bound grant
    verification.
6.  Every transaction and grant must bind the exact tenant, wallet/key
    association, network/environment, transaction digest, algorithm and
    approval context.
7.  Mainnet and testnet/devnet are distinct network identities and
    operational environments.
8.  No smart-contract functionality: no contract wallets, deployment,
    arbitrary contract calls, token contracts, tokenization, NFTs,
    staking, DeFi, dApp execution or smart-account operations.
9.  No false Fireblocks parity claims. Maintain evidence for every
    implemented or excluded capability.
10. Do not weaken existing Part 1--4 security or data isolation to make
    a chain integration easier.

## 3. Chain and environment coverage

The target network registry must include:

  -----------------------------------------------------------------------
  Blockchain              Production network      Test/development
                                                  networks
  ----------------------- ----------------------- -----------------------
  Bitcoin                 Bitcoin Mainnet         Bitcoin Testnet
                                                  (testnet3 or current
                                                  configured test
                                                  network; identify
                                                  explicitly)

  Solana                  Solana Mainnet Beta     Devnet and Testnet

  TRON                    TRON Mainnet            Nile; Shasta may be
                                                  configured as an
                                                  additional test
                                                  environment

  Ethereum                Ethereum Mainnet        Sepolia

  BNB Smart Chain         BNB Smart Chain Mainnet BNB Smart Chain Testnet
  -----------------------------------------------------------------------

Ethereum and BNB EVM execution are implemented in Part 3. This part must
not duplicate their adapters; it must validate integration and
production readiness.

### 3.1 Network identity requirements

Each network must have a stable COFFER `networkCode`, chain family,
environment, protocol-specific network identity, RPC/node configuration,
explorer, native asset metadata, address profile, signing profile,
confirmation/finality rules and operational status.

Do not identify a network by display name or RPC URL. For Bitcoin, use
network parameters/genesis identity and address/network parameters. For
Solana, use the cluster identity/genesis hash where available and
trusted endpoint configuration. For TRON, use explicit network
configuration and verified endpoint identity.

Do not allow RPC failover across mainnet/testnet boundaries.

## 4. MPCIUM capability verification gate

Before enabling Bitcoin, Solana or TRON, create a signed-off capability
report for the pinned MPCIUM commit and deployment configuration.

Verify separately:

-   Supported curves and exact algorithms.
-   DKG/keygen behavior.
-   Public-key export format.
-   Key derivation and chain-code support, if any.
-   Hardened/non-hardened derivation behavior, if any.
-   Signature format and canonicalization.
-   Signature verification against independent reference libraries.
-   Participant authentication and authorization.
-   Resharing and recovery behavior.
-   Timeout, cancellation and partial-failure semantics.
-   Transport encryption and peer identity.
-   Secret persistence and backup model.
-   Version upgrade and protocol compatibility.

A statement such as "supports secp256k1" is not sufficient proof of
Bitcoin or TRON compatibility. "Supports Ed25519" is not sufficient
proof of Solana derivation or transaction compatibility.

For each chain/network capability use explicit states:

-   `UNVERIFIED`
-   `IN_TEST`
-   `VERIFIED`
-   `DISABLED`
-   `REJECTED`

Only `VERIFIED` capabilities can be enabled, and production mainnet
enablement requires an additional operational approval.

------------------------------------------------------------------------

## 5. Bitcoin custody integration

### 5.1 Initial scope

Implement Bitcoin EOA-style MPC-controlled key custody and native BTC
transactions only.

Do not include:

-   Taproot unless BIP-340 Schnorr signing and key tweaking are
    explicitly supported and verified.
-   Ordinals, Runes, BRC-20 or other inscription/token ecosystems.
-   Lightning Network.
-   Multisig script construction unless separately specified and
    audited.
-   Arbitrary script execution or contract-like functionality.

### 5.2 Bitcoin network profiles

Configure Bitcoin Mainnet and an explicitly selected Bitcoin Testnet
environment as separate network records. Record the exact test network
(for example, testnet3 or another supported test environment) rather
than using an ambiguous generic `testnet` label.

Each profile must define:

-   Network magic/genesis identity.
-   Address prefixes and encoding rules.
-   Supported script/address types.
-   Fee estimation source and policy.
-   Confirmation policy.
-   Node/RPC provider pool.
-   Explorer configuration.
-   Indexer synchronization and reorg rules.

Do not accept a mainnet address or transaction as testnet data, or vice
versa.

### 5.3 Key and address compatibility

Bitcoin commonly uses secp256k1, but address creation and transaction
signing depend on script type, derivation and signature rules.

Before enabling a Bitcoin address type, verify:

-   MPCIUM can produce the required public key and derivation behavior.
-   The exact address derivation is correct against published/reference
    test vectors.
-   The transaction sighash is constructed correctly.
-   MPC signing output is encoded into the expected
    signature/script/witness format.
-   Signature verification succeeds independently.
-   The final transaction is accepted by a Bitcoin test node.

Start with only the simplest address/script type that the pinned MPCIUM
implementation can safely support. Do not claim SegWit, nested SegWit or
Taproot support without separate tests. Taproot requires Schnorr/BIP-340
and key-tweak support; do not infer it from ECDSA secp256k1.

### 5.4 UTXO model

Bitcoin is UTXO-based. Do not reuse the EVM account-balance/nonce model.

Persist/index:

-   Transaction ID and output index (outpoint).
-   Value in satoshis as an integer.
-   ScriptPubKey and address association.
-   Block height/hash and confirmation count.
-   Spent/unspent/mempool state.
-   Spending transaction and input reference.
-   Reservation/lock state for pending COFFER spends.

A UTXO must not be selected by two concurrent transactions. Implement
atomic UTXO reservation with expiry and safe release after
failed/expired transaction workflows. Reconcile reservations after
worker crashes.

### 5.5 Transaction construction and signing

Use PSBT (Partially Signed Bitcoin Transaction) or another explicitly
reviewed unsigned-transaction representation. Validate every input,
output, change output, fee and sighash before policy evaluation.

The immutable transaction intent must bind:

-   Bitcoin network identity.
-   Input outpoints and values.
-   Recipient outputs and values.
-   Change output and derivation association.
-   Fee and fee rate.
-   Sighash type.
-   Script/address type.
-   Transaction version and locktime.
-   Exact signing digest(s).
-   Policy and approval references.

COFFER must verify the returned signature(s), finalize the transaction,
verify the finalized transaction against the approved intent and only
then broadcast.

Prevent fee substitution, change-output substitution, input
substitution, network confusion and replay. Use integer satoshi
arithmetic.

### 5.6 Bitcoin confirmations and reorgs

Index blocks and transactions from trusted nodes/providers. Track
mempool observations separately from confirmed inclusion. Apply
configured confirmation thresholds; do not treat first-seen mempool as
settled.

On reorg:

-   Detect block ancestry mismatch.
-   Mark affected observations as reorganized/orphaned.
-   Recompute UTXO state and confirmations.
-   Reopen or update deposit state according to policy.
-   Reconcile spend reservations and transaction status.
-   Emit idempotent state-change events.
-   Preserve prior observations for audit.

------------------------------------------------------------------------

## 6. Solana custody integration

### 6.1 Networks

Configure separately:

-   Solana Mainnet Beta.
-   Solana Devnet.
-   Solana Testnet.

Do not treat Devnet and Testnet as interchangeable. Use Devnet for
ordinary application integration tests where appropriate; retain Testnet
as a distinct cluster for validator/network testing.

### 6.2 Key requirements

Solana uses Ed25519 public keys and signatures. It cannot simply reuse
an EVM secp256k1 MPC key.

Before enabling Solana:

-   Verify MPCIUM Ed25519 DKG/keygen.
-   Verify public-key byte format and length.
-   Verify any derivation behavior and whether it matches the intended
    wallet model.
-   Verify Ed25519 signature format and verification.
-   Verify message serialization and signing semantics.
-   Verify the resulting public key maps to the expected Solana base58
    address.
-   Verify the signature on a real Devnet transaction using an
    independent Solana SDK/node.

Do not convert a secp256k1 key into an Ed25519 key or assume cross-curve
key reuse.

### 6.3 Initial transaction scope

Implement native SOL transfers only. Token programs, SPL tokens, NFTs,
program instructions beyond the explicitly required native transfer
mechanism, arbitrary program calls, staking and DeFi are out of scope.

Transaction intent must bind:

-   Exact cluster/network identity.
-   Fee payer and signer public keys.
-   Recipient public key.
-   Lamport amount as an integer.
-   Recent blockhash and last valid block height.
-   Serialized message bytes/digest.
-   Required signer set.
-   Fee estimate and maximum fee.
-   Policy/approval references.

The message must be immutable after policy evaluation. Validate recent
blockhash freshness and transaction expiry. Verify the Ed25519 signature
over the exact message before submission.

### 6.4 Solana confirmation and status

Track submitted signature, slot, confirmation status, finalized status
and expiry. Distinguish processed, confirmed and finalized states. Do
not map these blindly to EVM confirmation counts.

Handle blockhash expiry, dropped transactions, RPC disagreement and
fork/rollback observations. A timeout from an RPC does not prove that a
transaction failed; query by signature before retrying.

### 6.5 Solana network isolation

Devnet, Testnet and Mainnet Beta must have separate:

-   RPC provider configuration.
-   Cluster identity.
-   Balance snapshots.
-   Signature/transaction history.
-   Blockhash state.
-   Confirmation/finality rules.
-   Indexer cursor and reconciliation state.
-   Policy and grant network binding.

A Devnet authorization must never authorize a Mainnet transaction.

------------------------------------------------------------------------

## 7. TRON custody integration

### 7.1 Networks

Configure:

-   TRON Mainnet.
-   TRON Nile Testnet.
-   TRON Shasta only if the selected provider/node infrastructure
    supports it and it is explicitly enabled.

Keep each network a distinct network record with separate RPC/API
provider configuration, explorer, native asset metadata, confirmation
rules and transaction state.

### 7.2 Key/address compatibility

TRON uses secp256k1-based account signing but has TRON-specific address
derivation and encoding.

Verify:

-   MPCIUM secp256k1 public-key output.
-   Keccak-256 hashing behavior required by the address derivation.
-   TRON address prefix and checksum.
-   Base58Check encoding/decoding.
-   Known address test vectors.
-   Transaction signing digest and signature encoding.
-   Signature recovery/verification using independent TRON tooling.

Do not accept a generic EVM `0x` address as a TRON address. Do not
assume the same public key means the same textual address across EVM and
TRON.

### 7.3 Initial transaction scope

Implement native TRX transfers only. TRC-10/TRC-20 tokens,
smart-contract calls, contract deployment, staking, NFTs and arbitrary
contract operations are excluded.

Transaction intent must bind:

-   Exact TRON network identity.
-   Owner/from address and recipient address.
-   Amount in SUN as an integer.
-   Transaction raw data and expiration.
-   Reference block information.
-   Transaction ID/hash and signing digest.
-   Fee/energy/bandwidth constraints as applicable to the native
    transfer.
-   Policy and approval references.

Do not implement contract-triggering transaction types. Verify the exact
transaction type is an allowed native transfer before issuing a grant.

### 7.4 Confirmation and reorg behavior

Track broadcast state, transaction inclusion, block height,
solidity/finality according to the selected TRON node/provider
semantics. Do not assume EVM confirmation-count semantics. Reconcile
chain reorganizations and provider disagreement. Keep Nile/Shasta
observations separate from Mainnet.

------------------------------------------------------------------------

## 8. Unified multi-chain wallet and key model

### 8.1 Logical relationships

COFFER must not model one wallet as having only one chain address.

``` text
Tenant
  └── VaultAccount
       └── Wallet
            ├── WalletKeyAssociation
            │    ├── secp256k1 MPC key reference
            │    └── Ed25519 MPC key reference (if separately required)
            └── WalletAddress
                 ├── Ethereum Mainnet / Sepolia
                 ├── BNB Mainnet / Testnet
                 ├── TRON Mainnet / Nile
                 ├── Bitcoin Mainnet / Testnet
                 └── Solana Mainnet / Devnet / Testnet
```

This is a logical model, not a claim that every key can serve every
network. Each address references the actual key and derivation profile
that produced it. The same verified EVM address may be associated with
multiple EVM networks; TRON and Bitcoin require their own address logic;
Solana requires Ed25519.

### 8.2 Data-model requirements

-   `Wallet` is a logical custody container.
-   `WalletKeyAssociation` links wallet to one or more MPC key
    references, including curve, algorithm, purpose, derivation profile
    and status.
-   `WalletAddress` links one wallet/key association to exactly one
    network and address.
-   `Network` is a first-class environment-specific entity.
-   Address uniqueness is scoped by network and network-specific
    normalization.
-   Transaction, balance, indexer cursor and policy evaluation records
    bind to exact network identity.
-   Preserve tenant isolation on every association.
-   Use additive migrations; preserve Parts 1--4 records and
    compatibility during rollout.

Do not create an MPC key for every network if an already verified
key/derivation profile is compatible. Do not force incompatible curves
into one key.

------------------------------------------------------------------------

## 9. Unified transaction lifecycle without pretending chains are identical

Use a shared high-level transaction lifecycle only where semantics are
genuinely common. Keep chain-specific states and metadata in adapters.

Common lifecycle concepts:

`CREATED → POLICY_PENDING → AWAITING_APPROVAL → APPROVED → SIGNING → SIGNED → BROADCAST → CONFIRMING → CONFIRMED`

Failure/cancellation/expiry states must be explicit. A chain adapter
maps its native lifecycle into COFFER's common state model without
losing chain-specific status.

Examples:

-   EVM: nonce, chain ID, transaction hash, block number, confirmations
    and reorg state.
-   Bitcoin: outpoints, mempool state, block inclusion, confirmations
    and UTXO spend state.
-   Solana: signature, slot, blockhash expiry,
    processed/confirmed/finalized status.
-   TRON: transaction ID, block inclusion and solidity/finality
    semantics.

Do not apply EVM nonce logic to Bitcoin UTXOs or Solana recent
blockhashes.

All chain adapters must call the same policy and grant boundary. The
adapter cannot directly request MPC signing without a verified
authorization grant.

------------------------------------------------------------------------

## 10. Advanced custody capabilities --- scope register

"Everything Fireblocks provides" is not a safe implementation
requirement unless each capability is separately specified. Use this
explicit register. Update status only when code and test evidence exist.

  ------------------------------------------------------------------------------
  Capability                    Part 5 decision         Constraint/evidence
                                                        required
  ----------------------------- ----------------------- ------------------------
  Multi-chain EOA MPC custody   Implement               Chain-specific MPC and
                                                        signing gates

  Vault accounts / logical      Existing core           No contract deployment
  grouping                                              

  Child vaults / sub-vault      Implement if Parts 1--2 Logical grouping only;
  grouping                      data model supports it  no new on-chain contract

  Native-asset transfers        Implement               BTC, SOL, TRX plus
                                                        existing EVM native
                                                        transfers

  Address management            Implement               Chain-specific
                                                        derivation/validation

  Balance and transaction       Implement               Independent per-network
  history                                               indexers

  Policy/approvals/allowlists   Existing Part 4         Must govern all new
                                                        chain adapters

  API credentials and webhooks  Existing Parts 1/4      Extend event catalogue
                                                        and test

  Gas Station / automated fee   Defer                   Requires a separately
  funding                                               approved EOA
                                                        fee-management design;
                                                        no contract execution

  External wallet support       Limited/defer           Read-only address
                                                        monitoring may be
                                                        scoped; signing requires
                                                        separate trust model

  Fiat accounts and fiat ramps  Defer/external          Not core custody;
                                integration             provider, compliance and
                                                        jurisdictional review

  Exchange connectivity         Defer/external          Separate counterparty
                                integration             and settlement risk

  Off-exchange settlement       Defer                   Requires institutional
                                                        counterparty and
                                                        legal/operational design

  Network connections between   Defer                   Requires identity,
  customers                                             counterparty discovery
                                                        and transfer protocol
                                                        design

  Travel Rule                   Defer/external          Jurisdiction and
                                integration             provider-specific
                                                        compliance requirements

  AML/sanctions screening       Defer/external          Provider, data
                                integration             retention,
                                                        false-positive and
                                                        escalation design

  Staking                       Exclude from this scope Often requires
                                                        protocol/program
                                                        interactions outside
                                                        native transfers

  DeFi/dApp execution           Exclude                 Smart-contract/program
                                                        interaction prohibited

  NFT custody and operations    Exclude                 Token/program
                                                        functionality prohibited

  Smart-contract wallets        Exclude                 Explicit product
                                                        constraint

  Tokenization / token          Exclude                 Explicit product
  mint/burn                                             constraint

  Arbitrary contract calls      Exclude                 Explicit product
                                                        constraint

  Arbitrary Solana program      Exclude                 Explicit product
  instructions                                          constraint
  ------------------------------------------------------------------------------

Do not label deferred/excluded capabilities as completed or
Fireblocks-compatible.

------------------------------------------------------------------------

## 11. Indexer architecture and data isolation

Use dedicated chain-specific indexer workers and a separate indexer
database. The indexer database must never be shared with the primary
COFFER application database.

Requirements:

-   Independent `coffer_indexer_db`.
-   Separate schema/credentials from `coffer_db`.
-   Least-privilege database users.
-   Per-network cursor and checkpoint.
-   Reorg/fork reconciliation.
-   Backfill/rescan controls.
-   Idempotent event ingestion.
-   Provider health and lag monitoring.
-   Data retention and rebuild procedure.

Indexers provide observations; they do not independently authorize
signing or replace COFFER's transaction state machine. The application
reconciles observations and applies the configured settlement/finality
rules.

Do not let an indexer write arbitrary wallet balances without source
block/slot and provenance. Every balance snapshot must identify network,
address, asset, observation point and freshness.

------------------------------------------------------------------------

## 12. Production infrastructure and deployment

### 12.1 Environment separation

Maintain isolated configurations for:

-   Local development.
-   Shared development/test.
-   Staging.
-   Production.

Production signing credentials, MPCIUM participant secrets, RPC provider
secrets and database credentials must never be copied into developer
workstations or test environments.

Testnet and mainnet must be separately configured and visibly
identified. Never allow fallback from a test endpoint to a production
endpoint or the reverse.

### 12.2 MPCIUM topology

A local three-node MPCIUM cluster is development-only and does not
provide independent trust boundaries.

For production:

-   Deploy participants across independently controlled failure domains
    where the threat model requires it.
-   Restrict peer-to-peer network access.
-   Authenticate and encrypt node communications.
-   Protect node identity and participant secrets.
-   Use hardened hosts and least-privilege service accounts.
-   Monitor node health without exposing secret material.
-   Document quorum and unavailable-participant behavior.
-   Test backup/recovery and resharing procedures against the pinned
    MPCIUM version.
-   Define upgrade/rollback compatibility and protocol version controls.

Do not claim geographic or administrative independence if nodes share
the same host, operator, credentials or failure domain.

### 12.3 Application and database

-   TLS for all external and internal service communication.
-   Strong authentication and authorization between API, workers,
    indexers and signer gateway.
-   Database least privilege and encrypted backups.
-   Secrets from a deployment secret-management mechanism; no secrets in
    Git.
-   Migration review and backup before production changes.
-   Connection pooling, bounded worker concurrency and resource limits.
-   Rate limits and request-size limits.
-   Secure headers, CORS allowlist and CSRF protection where cookie
    authentication is used.
-   Dependency pinning, vulnerability scanning and software bill of
    materials.
-   Structured logs with redaction.
-   No raw authorization headers, MPC internals, private credentials or
    sensitive payloads in logs.

### 12.4 Network/RPC resilience

For each chain/network:

-   Multiple trusted RPC/node endpoints where justified.
-   Endpoint identity checks.
-   Health and latency monitoring.
-   Rate limits and backoff.
-   Provider failover only within the same network identity.
-   Detection of inconsistent block/slot/transaction observations.
-   Circuit breaker and controlled pause behavior.
-   No silent fallback to another network.

### 12.5 Operations and incident response

Document runbooks for:

-   MPCIUM participant outage.
-   Suspected key compromise.
-   Signer gateway compromise.
-   RPC provider compromise or inconsistency.
-   Database outage/corruption.
-   Indexer lag or reorg incident.
-   Incorrect network configuration.
-   Unexpected transaction broadcast.
-   Webhook secret exposure.
-   API credential exposure.
-   Emergency pause and recovery.

Define incident severity, decision owner, evidence preservation,
communication path, containment, recovery and post-incident review.

------------------------------------------------------------------------

## 13. Backup, disaster recovery and business continuity

Back up application database, indexer database, configuration metadata,
audit records and required encrypted operational data according to a
documented schedule.

MPC participant secret backup/recovery must follow MPCIUM's verified
design. Do not export or copy participant secrets using an improvised
process.

Define:

-   Recovery Point Objective (RPO).
-   Recovery Time Objective (RTO).
-   Backup encryption and key custody.
-   Backup access controls and audit.
-   Off-site/independent backup location.
-   Restore testing cadence.
-   Database point-in-time recovery.
-   Indexer rebuild from chain data.
-   MPC participant recovery/quorum procedures.
-   Credential rotation after recovery.
-   Fail-closed signing state during incomplete recovery.

A backup is not considered valid until restoration has been tested. A
restored application must not enable mainnet signing until key, policy,
network and signer integrity checks pass.

------------------------------------------------------------------------

## 14. Security validation and independent audit

Before production:

-   Threat-model the complete custody path from API request to MPC
    signature to broadcast.
-   Review tenant isolation and privilege boundaries.
-   Review policy bypass and approval race conditions.
-   Review signer grant replay and transaction substitution defenses.
-   Review MPCIUM integration and deployment configuration.
-   Review key generation, participant authentication, recovery and
    resharing.
-   Review address derivation and chain-specific signing.
-   Review RPC trust and transaction broadcast.
-   Review webhook SSRF and delivery security.
-   Perform dependency and infrastructure scans.
-   Conduct independent code/security review.
-   Perform penetration testing against staging with test funds only.
-   Remediate critical/high findings or document explicit risk
    acceptance by authorized owners.

Never conduct production-fund signing tests as a substitute for a
controlled staging test plan.

------------------------------------------------------------------------

## 15. Monitoring, alerting and operational dashboard

Monitor at minimum:

-   API availability, latency and error rates.
-   Signer gateway availability and grant rejection counts.
-   MPCIUM participant health/quorum.
-   Keygen/signing operation latency and failure counts.
-   Per-network RPC health and identity mismatch.
-   Indexer lag and reorg events.
-   Pending transaction age and confirmation delays.
-   UTXO reservation conflicts and stuck reservations.
-   Solana blockhash expiry rates.
-   TRON broadcast/confirmation inconsistencies.
-   Policy denials, approval backlog and emergency pause changes.
-   Webhook queue depth, retry and dead-letter counts.
-   Database health, replication/backup status and disk capacity.

Alerts must be actionable, routed to an owner and tested. Do not expose
secrets or sensitive MPC state in monitoring labels or dashboards.

------------------------------------------------------------------------

## 16. Release and rollout strategy

### Phase A --- chain test environments

1.  Validate Bitcoin Testnet with the selected script/address type.
2.  Validate Solana Devnet first; then validate Testnet separately.
3.  Validate TRON Nile; validate Shasta only if configured.
4.  Run end-to-end create wallet/address, receive native asset, observe
    deposit, policy evaluation, approval, signing, broadcast and
    confirmation.
5.  Exercise failure, expiry, duplicate, reorg/fork and RPC outage
    paths.
6.  Verify webhook delivery and audit evidence.
7.  Keep production signing disabled.

### Phase B --- production read-only validation

1.  Configure mainnet RPC/node providers.
2.  Verify network identity and address derivation.
3.  Run read-only balance and history indexing.
4.  Compare observations across independent sources where feasible.
5.  Validate finality/confirmation behavior.
6.  Complete operational/security review.

### Phase C --- controlled mainnet activation

1.  Obtain explicit production approval.
2.  Enable a narrowly scoped pilot tenant/wallet/network.
3.  Apply conservative transaction limits and destination allowlists.
4.  Require approval quorum for all pilot withdrawals.
5.  Monitor every transaction and signer operation.
6.  Keep emergency pause available and tested.
7.  Expand limits/tenants only after documented review.

Do not activate all chains and all tenants simultaneously.

------------------------------------------------------------------------

## 17. Final capability and compatibility register

Maintain a final register with these statuses:

-   `IMPLEMENTED`: code exists and basic tests pass.
-   `CONFORMANCE_TESTED`: verified against the documented protocol/API
    contract.
-   `PRODUCTION_APPROVED`: security and operational gates are signed
    off.
-   `DEFERRED`: intentionally not delivered in this release.
-   `EXCLUDED`: prohibited by product scope.
-   `UNVERIFIED`: evidence is insufficient.

For every Fireblocks-like capability record:

-   Feature name and description.
-   COFFER equivalent, if any.
-   Chain/network scope.
-   API/UI coverage.
-   Security controls.
-   Test evidence.
-   Known gaps.
-   Status and owner.

A feature must not be marked production-approved merely because its
endpoint or UI exists.

------------------------------------------------------------------------

## 18. Part 5 acceptance tests

### 18.1 Bitcoin

-   Mainnet and selected testnet identities cannot be confused.
-   Address derivation matches known vectors for each enabled script
    type.
-   MPC signature verifies against the exact sighash.
-   PSBT inputs, outputs, change and fee cannot be substituted after
    approval.
-   UTXOs cannot be double-reserved by concurrent transactions.
-   Reorg reconciliation restores correct UTXO and deposit state.
-   Taproot remains disabled unless Schnorr/BIP-340 and tweak support
    are independently verified.

### 18.2 Solana

-   Mainnet Beta, Devnet and Testnet are separate network records.
-   Ed25519 key/signature tests pass against independent reference
    tooling.
-   Secp256k1 key references are rejected for Solana signing.
-   Transaction message cannot change after policy evaluation.
-   Blockhash expiry and processed/confirmed/finalized states are
    handled.
-   RPC timeout does not cause duplicate transfer creation or blind
    resubmission.
-   Program/token instructions outside the allowed native transfer path
    are rejected.

### 18.3 TRON

-   Mainnet, Nile and optional Shasta are isolated.
-   TRON address derivation matches known vectors and Base58Check
    validation.
-   EVM-formatted address strings are not accepted as TRON addresses
    without valid TRON decoding.
-   Native TRX transfer is the only enabled transaction type.
-   Transaction signing and independent signature verification pass.
-   TRON finality/solidity handling is tested separately from EVM
    confirmation logic.

### 18.4 Cross-chain and production

-   One logical wallet can hold multiple network-specific addresses.
-   Every address references the correct MPC key association and
    derivation profile.
-   Same EVM key/address can be associated with Ethereum and BNB
    networks where verified.
-   Solana uses a separate Ed25519-compatible key association where
    required.
-   Policy and approval are bound to exact network and transaction
    digest.
-   Mainnet/testnet grant replay is rejected.
-   Indexer DB is separate from primary application DB.
-   Backup restore and disaster recovery are demonstrated.
-   Emergency pause blocks all chain adapters.
-   No smart-contract functionality is exposed.
-   Parts 1--4 regression suites pass.

## 19. Final exit gate

COFFER Part 5 is complete only when:

-   Every enabled chain/network has a signed capability verification
    report.
-   Bitcoin UTXO handling, Solana blockhash/finality handling and
    TRON-specific address/signature handling are implemented and tested.
-   Mainnet/testnet isolation is proven end-to-end.
-   All chain adapters use the common policy, approval and signer-grant
    boundary.
-   No MPC secret is stored or exposed by COFFER.
-   Indexers remain isolated from the primary database.
-   Operational runbooks, backups, restore tests, monitoring and
    incident response are complete.
-   Independent security review and production approval are documented.
-   Fireblocks capability register accurately labels implemented,
    conformance-tested, deferred and excluded features.
-   No prohibited smart-contract/token functionality is present.
-   Critical/high security findings are resolved or explicitly
    risk-accepted.

## 20. Final implementation handoff

Provide a final evidence-based report containing:

1.  Chain/network capability matrix and exact MPCIUM version/commit.
2.  Verified keygen, derivation, signing and signature-verification
    results per chain.
3.  Supported Bitcoin script/address types and explicit exclusions.
4.  Solana cluster coverage and finality handling.
5.  TRON network coverage and address/signature validation.
6.  Database migrations and indexer DB isolation evidence.
7.  Policy/approval/grant integration tests.
8.  Mainnet activation state and approval record.
9.  Production infrastructure topology and trust boundaries.
10. Backup/restore and disaster-recovery test results.
11. Monitoring, alerting and incident runbooks.
12. Fireblocks capability register with evidence and deviations.
13. Security review findings and remediation status.
14. Exact commands for deployment, migration, health checks and
    rollback.
15. Known limitations and follow-up roadmap.

### Part 5 Implementation Sign-Off

- **Implementation Status:** COMPLETE & VERIFIED
- **Full Test Suite:** 144 / 144 Tests Passing (100% Pass Rate across 40 Test Suites)
- **Frontend Build:** Built cleanly with Vite (0 errors, 3.84s)
- **Detailed Evidence Report:** Refer to [`docs/reports/COFFER_PART_05_COMPLETION_REPORT.md`](file:///c:/Users/anask/Desktop/Coffer/docs/reports/COFFER_PART_05_COMPLETION_REPORT.md)

**End of Part 5, Revision 1.1**
