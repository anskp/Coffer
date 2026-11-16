# COFFER --- Part 3 of 5

## Core EVM networks, balances, indexing, deposits and native-asset transactions

**Document ID:** COFFER-PART-03\
**Baseline:** COFFER Digital Asset Custody Blueprint v0.5, Part 1 and
Part 2\
**Purpose:** Deliver the first end-to-end EVM EOA custody workflow\
**Status:** Build specification --- not an implementation, audit, or
production certification

------------------------------------------------------------------------

# 0. Mandatory instructions and scope lock

You are continuing the existing COFFER repository. Part 1 and Part 2 are
prerequisites. Inspect their completion reports, existing source code,
database migrations, APIs, tests and operational setup before changing
anything.

Do not scaffold over the existing project, rewrite completed modules,
reset databases or silently change established interfaces. Preserve the
existing JavaScript + Node.js LTS + Express backend, React frontend,
MySQL + Prisma primary database, MPCIUM integration, `SignerProvider`,
signer gateway, key registry, vault/wallet model, audit, idempotency and
transactional outbox.

## 0.1 Important scope decision: no smart-contract functionality

This COFFER build is EOA MPC custody only. **Do not implement
smart-contract functionality.**

Explicitly excluded from this part:

-   Smart-contract deployment or wallet contracts.
-   Contract calls or contract transaction construction.
-   ERC-20, ERC-721, ERC-1155 or other token transfer execution.
-   Token approvals, allowance changes, spender permissions or arbitrary
    calldata.
-   Token minting, burning, tokenization and smart transfers.
-   DeFi, dApp, staking-contract or WalletConnect interactions.
-   Contract simulation or arbitrary contract execution.

The source blueprint describes native and selected token transfers and
supported contract-call construction. Those contract-dependent
capabilities are **not authorized in this implementation scope**. Do not
silently add them. If product requirements later change, obtain explicit
scope approval and create a separate threat model and specification.

For this part, implement EVM **native-asset EOA transfers** and
native-asset balance/deposit observation only. A token/contract metadata
registry may be represented as disabled future metadata only if needed
for compatibility inventory; it must not enable contract reads or
writes.

## 0.2 Network rollout

-   Start with Ethereum Sepolia for end-to-end development.
-   Add another EVM network only after its chain ID, address behavior,
    transaction type, fee model, RPC behavior, finality and reorg tests
    pass.
-   Do not automatically enable every EVM network.
-   Polygon, BNB Smart Chain, Base and Arbitrum are candidates, not
    automatically supported networks.
-   Bitcoin is Part 5.
-   Solana is a gated later rollout.
-   TRON, Cosmos and other networks remain deferred.

## 0.3 Database separation

-   COFFER's primary database remains `coffer_db`.
-   The EVM indexer must use a separate database, for example
    `coffer_indexer_db`.
-   Never point the indexer at `coffer_db`.
-   Never share the primary database with indexer storage.
-   Keep indexer process and storage independently
    rebuildable/rescannable.
-   Do not treat indexer observations as the authority for signing
    authorization.

## 0.4 No fake functionality

-   No hard-coded balances.
-   No fabricated confirmations.
-   No mock signatures presented as MPCIUM signatures.
-   No simulated broadcast presented as a real chain submission.
-   No placeholder endpoints marked complete.
-   No "completed" status before configured confirmation/finality
    criteria are met.
-   If a network/provider is unavailable, return an explicit
    degraded/unavailable state.

------------------------------------------------------------------------

# 1. Part 3 objective

Deliver a complete Ethereum Sepolia testnet flow:

1.  Use a Part 2 EOA MPC wallet and validated address.
2.  Register and validate the network/RPC configuration.
3.  Observe native-asset balances and inbound transfers.
4.  Index blocks and native transaction activity in the isolated indexer
    database.
5.  Detect deposits to COFFER wallet addresses.
6.  Track confirmations and reorgs.
7.  Create an immutable native-transfer intent.
8.  Run preflight checks and fee estimation.
9.  Reserve a unique account nonce safely.
10. Serialize the exact EVM transaction.
11. Obtain the Part 4 policy/approval integration seam without bypassing
    it.
12. Request a transaction-bound signing grant.
13. Sign through the Part 2 signer gateway and real MPCIUM provider.
14. Independently verify the signature.
15. Broadcast the exact signed transaction.
16. Track submitted, confirming and completed/failed lifecycle states.
17. Reconcile API state with chain evidence.
18. Publish durable, versioned events through the existing outbox
    foundation.

Part 3 may implement a restrictive development policy gate only if Part
4 is not yet available. That gate must fail closed and be clearly marked
temporary. It must not be mistaken for the final institutional policy
engine.

------------------------------------------------------------------------

# 2. Architecture and service boundaries

## 2.1 Target topology

``` text
React Admin Console / Customer API Client
                  |
                  v
             coffer-api
                  |
       +----------+-----------+
       |                      |
       v                      v
Network / Asset          Transaction Domain
Registry                 + Intent State Machine
       |                      |
       |                      v
       |                 Preflight / Fee Quote
       |                      |
       |                      v
       |                 Signer Gateway
       |                      |
       |                      v
       |                 MPCIUM Cluster
       |                      |
       +----------------------+
                  |
                  v
             EVM Adapter
                  |
           Configured RPCs
                  |
             EVM Network

EVM Network
     |
     v
coffer-indexer-evm
     |
     v
coffer_indexer_db (separate database)
     |
     v
Normalized Chain Events
     |
     v
coffer-worker / Reconciler
     |
     v
coffer_db (business state, deposits, transactions, outbox)
     |
     v
Webhook Dispatcher (Part 4 integration)
```

## 2.2 Service responsibilities

### `coffer-api`

-   Tenant-authenticated API.
-   Network and asset read APIs.
-   Wallet balance/deposit/transaction APIs.
-   Transfer intent creation and retrieval.
-   Fee quote and preflight APIs.
-   Permission checks and idempotency.
-   Must not contain direct MPCIUM protocol implementation.

### `coffer-worker`

-   Transaction state progression.
-   Nonce reservation expiry/reconciliation.
-   Broadcast retry/reconciliation where safe.
-   Deposit event processing.
-   Confirmation/finality progression.
-   Reconciliation and outbox processing.
-   No direct arbitrary signing path.

### `coffer-indexer-evm`

-   Independent EVM RPC observer.
-   Block/header/log/transaction observation required for native
    transfers.
-   Address matching.
-   Checkpoints and cursors.
-   Reorg detection and rollback/replay.
-   Writes only to `coffer_indexer_db`.
-   Emits normalized observations to the COFFER processing boundary.

### EVM adapter

-   Chain ID and network validation.
-   EOA address validation.
-   Native transaction construction.
-   Fee estimation.
-   Nonce coordination interface.
-   Exact serialization and digest calculation.
-   Signature attachment/verification.
-   Broadcast and transaction lookup.

### Signer gateway

-   Accepts only authorized, transaction-bound signing requests.
-   Validates the Part 2 grant.
-   Does not make policy decisions.
-   Does not accept arbitrary public caller digests.
-   Routes to MPCIUM through `SignerProvider`.

------------------------------------------------------------------------

# 3. Network registry and RPC management

## 3.1 Network registry purpose

Represent each enabled chain/network with explicit, versioned
configuration. Do not infer network identity from a user-supplied chain
name.

Required fields:

-   Canonical network key.
-   Display name.
-   Chain ID.
-   Environment: mainnet/testnet/devnet.
-   Network family: EVM.
-   Native asset ID.
-   Native symbol and decimals.
-   Enabled/disabled state.
-   Confirmation/finality policy reference.
-   RPC provider set.
-   RPC priority and failover policy.
-   Request rate budget.
-   Timeout/retry settings.
-   Secret reference for authenticated RPC credentials.
-   Configuration version and audit metadata.

Do not store RPC API secrets in source code, frontend bundles or plain
logs.

## 3.2 Initial network

Implement Ethereum Sepolia as the initial end-to-end network:

-   Chain ID: `11155111`.
-   Environment: testnet.
-   Native asset: Sepolia test ETH.
-   Address format: EVM 20-byte address.
-   Transaction family: EVM account-based transaction.

Verify chain ID from each configured RPC using `eth_chainId`. A provider
returning a different chain ID must be marked unhealthy and must not be
used for transaction construction or broadcast.

## 3.3 RPC provider management

Implement:

-   Multiple RPC provider records per network.
-   Primary/secondary priority.
-   Health status and last successful check.
-   Latency and error-rate observations.
-   Per-provider rate budget.
-   Timeout and bounded retry.
-   Circuit-breaker behavior.
-   Failover only to a provider that reports the expected chain ID.
-   Secret references, not secret values, in the database.

Do not automatically fail over during a sensitive operation if the
alternate provider's chain view is inconsistent. Compare block
height/hash and chain identity before trusting it.

## 3.4 RPC methods required for native EVM flow

Implement a provider interface for the methods actually required by this
part, such as:

-   `eth_chainId`
-   `eth_blockNumber`
-   `eth_getBlockByNumber`
-   `eth_getBlockByHash`
-   `eth_getTransactionByHash`
-   `eth_getTransactionReceipt`
-   `eth_getBalance`
-   `eth_getTransactionCount`
-   `eth_estimateGas`
-   `eth_feeHistory` where supported
-   `eth_gasPrice` for legacy fee fallback where appropriate
-   `eth_sendRawTransaction`

Do not assume every provider supports every optional method. Record
capability and fallback behavior. Do not use `eth_call` for contract
interactions in this part.

## 3.5 Network readiness

A network can be enabled only when:

-   RPC chain ID matches configured chain ID.
-   At least one provider passes health checks.
-   Address validation is configured.
-   Fee strategy is configured.
-   Confirmation/finality policy is defined.
-   Indexer can fetch and persist block observations.
-   Native transfer serialization/signature tests pass.
-   Reorg handling has passed testnet scenarios.

------------------------------------------------------------------------

# 4. Native asset registry and amount representation

## 4.1 Native asset model

Represent native assets separately from network records.

Required fields:

-   Asset ID.
-   Network ID.
-   Asset type: `NATIVE`.
-   Symbol.
-   Decimals.
-   Status.
-   Display metadata.
-   Created/updated timestamps.

Do not conflate the same symbol on different networks. Asset identity
must be network-scoped.

## 4.2 Amount handling

-   Store and calculate values in integer base units.
-   Never use JavaScript floating-point `Number` for monetary
    arithmetic.
-   Use `BigInt` internally where appropriate.
-   Define API serialization for large integers as decimal strings.
-   Validate amount precision against native asset decimals.
-   Reject negative, zero (unless explicitly supported for a specific
    operation), malformed or overflow values.
-   Do not silently round user-entered values.
-   Keep fee amount and transfer amount distinct.

## 4.3 Token metadata

The blueprint includes a broader asset/token registry. This part's
no-smart-contract scope means:

-   Do not execute token transfers.
-   Do not read token balances through contract calls.
-   Do not call token contracts for metadata.
-   Do not create token approvals.
-   Do not create token transaction payloads.
-   Do not expose token transfer UI as active functionality.

If token records are needed for future roadmap tracking, mark them
`DISABLED_NOT_IN_SCOPE`, and do not treat them as spendable assets.

------------------------------------------------------------------------

# 5. EVM adapter

## 5.1 Adapter responsibilities

Create a chain-specific adapter boundary. Domain services must not
manually assemble RLP/EIP-1559 transaction bytes.

The EVM adapter owns:

-   EVM address validation.
-   Chain ID validation.
-   Native transaction request validation.
-   Nonce input and reservation interface.
-   Gas estimation.
-   Fee quote construction.
-   Transaction serialization.
-   Signing digest calculation.
-   Signature validation and attachment.
-   Raw transaction hash calculation.
-   Broadcast.
-   Transaction and receipt lookup.
-   Confirmation/finality status interpretation.

Use a maintained EVM library already present in the repository if
appropriate. Inspect dependency versions and license before adding
another library. The project has previously considered `viem`; use it
only after validating version/API compatibility with the existing
codebase.

## 5.2 Address validation

-   Validate 20-byte EVM address format.
-   Validate hex encoding and checksum policy.
-   Normalize addresses consistently for database lookup while retaining
    canonical display form.
-   Bind every address to a network context.
-   Verify wallet address corresponds to the Part 2 public key using
    known test vectors.
-   Reject malformed addresses before creating an intent.
-   Never assume a syntactically valid address is owned by COFFER.

## 5.3 Native transfer only

A supported transaction in this part is an EOA-to-EOA native-asset
transfer.

Transaction fields include:

-   Chain ID.
-   Sender address.
-   Recipient address.
-   Value in base units.
-   Nonce.
-   Gas limit.
-   Fee fields.
-   Transaction type.
-   Optional supported native transaction data field only if it is fixed
    to empty bytes.

Reject arbitrary calldata and non-empty `data`. Reject contract creation
transactions (empty `to`). Reject transaction types or features not
explicitly tested.

## 5.4 Transaction types and fees

-   Prefer EIP-1559 transactions on networks that support them and where
    the selected library/provider returns valid fee data.
-   Support legacy gas-price transactions only where the network
    requires or explicitly supports that mode.
-   Store transaction type and fee model in the immutable transaction
    snapshot.
-   Validate `maxFeePerGas >= maxPriorityFeePerGas`.
-   Apply configured maximum fee and maximum total spend limits.
-   Define fee quote expiry.
-   Revalidate fee and balance before signing if the quote has expired.
-   Never silently increase a fee beyond the authorized ceiling.

## 5.5 Serialization and digest

The adapter must:

1.  Build a canonical native transfer request.
2.  Validate chain ID, sender, recipient, value, nonce and fee fields.
3.  Serialize the unsigned transaction using the selected transaction
    type.
4.  Calculate the exact signing digest according to the transaction
    standard.
5.  Return digest and serialized transaction evidence to the transaction
    service.
6.  Ensure the authorization grant binds the exact digest and
    transaction intent.
7.  Submit the exact digest to the signer gateway.
8.  Validate signature components and expected signer public
    key/address.
9.  Attach the signature without changing any other transaction field.
10. Serialize the signed transaction.
11. Recompute the transaction hash locally.
12. Broadcast the exact raw bytes.
13. Verify the RPC-returned hash matches the locally computed hash.

Do not derive the signing digest by hashing an arbitrary JSON object or
a human-readable transaction summary.

## 5.6 Signature verification

-   Independently verify signature against the exact signing digest.
-   Verify recovered signer address matches the wallet's expected EOA
    address.
-   Validate chain-specific signature fields and canonical encoding.
-   Reject invalid or malformed signature results.
-   Verify that the signed transaction's fields match the approved
    immutable intent.
-   Verify raw signed transaction hash before broadcast.
-   Include test vectors for the chosen transaction type and library
    version.

Do not assume a generic MPC signature byte string can be attached
directly. Implement and test the exact EVM signature encoding/recovery
requirements.

------------------------------------------------------------------------

# 6. Independent EVM indexer

## 6.1 Purpose

The indexer observes chain activity independently from the custody API
and stores chain evidence in an isolated database.

It is not the source of authorization decisions and must not be able to
initiate signing.

## 6.2 Separate database

Create a dedicated indexer database and configuration:

-   Example database: `coffer_indexer_db`.
-   Separate database user and credentials.
-   Separate Prisma schema/client or another explicitly selected
    persistence layer.
-   Separate migrations.
-   Separate backup/restore procedure.
-   Separate retention policy.

Startup must fail if the configured indexer database resolves to the
same database/schema as `coffer_db`.

Add an automated test that proves the two configured database targets
are different.

## 6.3 Indexer records

At minimum, persist:

-   Network ID.
-   Block number.
-   Block hash.
-   Parent hash.
-   Timestamp.
-   Transaction hash.
-   Transaction index.
-   From address.
-   To address.
-   Native value in base units.
-   Receipt status where available.
-   Gas used and effective gas price where available.
-   Checkpoint/cursor.
-   Observation timestamp.
-   Reorg/orphan status.

Use stable chain identifiers and unique constraints to deduplicate
observations.

## 6.4 Native inbound transfer detection

Detect native transfers by inspecting transactions in indexed blocks:

-   Match `to` address against registered COFFER wallet addresses.
-   Record transaction hash and block evidence.
-   Record sender, recipient, native amount and network.
-   Associate the deposit with the correct tenant/vault/wallet using the
    COFFER address registry.
-   Deduplicate by network + transaction hash + transaction index and
    other necessary chain identifiers.
-   Treat self-transfers and outgoing transfers distinctly.
-   Do not count a transaction as successful until receipt/status
    evidence is available and successful.

Do not assume a transfer is a deposit solely because a transaction is
sent to a familiar address. Verify chain, block, transaction and receipt
evidence.

## 6.5 Checkpoints and cursors

-   Persist last fully processed block and hash.
-   Process blocks in a deterministic order.
-   Commit block observations and checkpoint atomically within indexer
    storage.
-   On restart, resume from a safe checkpoint.
-   Handle partially processed blocks without duplicate effects.
-   Record scan range and cursor for every rescan job.
-   Apply bounded concurrency and RPC rate limits.

## 6.6 Reorg detection

For each newly observed block:

-   Compare its parent hash with the previously accepted block hash.
-   Detect a mismatch.
-   Find the common ancestor using stored block hashes and RPC lookups.
-   Mark orphaned blocks and dependent observations as
    orphaned/provisional.
-   Rewind checkpoint to the common ancestor.
-   Replay canonical blocks.
-   Emit normalized rollback and replacement observations.
-   Reconcile dependent deposit and confirmation states in `coffer_db`.

Never permanently delete reorg evidence. Preserve the original
observation and the correction history.

## 6.7 Reorg and finality model

Use network-specific confirmation policy. Do not hard-code one
confirmation count for every EVM chain.

Represent:

-   `OBSERVED`
-   `PENDING_CONFIRMATIONS`
-   `CONFIRMED`
-   `FINALIZED` only where the network/provider exposes a trustworthy
    finality concept and the policy defines it.
-   `ORPHANED`
-   `REVERSED`
-   `RECONCILIATION_REQUIRED`

A deposit is not "final" merely because the UI has displayed it for a
period of time.

------------------------------------------------------------------------

# 7. Deposit domain and reconciliation

## 7.1 Deposit record

Persist business-facing deposit state in `coffer_db`, not in the indexer
database.

Fields should include:

-   Deposit ID.
-   Tenant/workspace.
-   Vault account.
-   Wallet and address.
-   Network and native asset.
-   Transaction hash.
-   Transaction index.
-   Block number/hash.
-   Sender and recipient.
-   Amount in base units.
-   Receipt status.
-   Confirmation count.
-   Deposit status.
-   First observed and last updated timestamps.
-   Indexer evidence reference.
-   Reorg/reconciliation state.

## 7.2 Deposit state transitions

Use explicit transitions such as:

-   `DETECTED`
-   `PENDING`
-   `CONFIRMING`
-   `CONFIRMED`
-   `FINALIZED` (only if supported/configured)
-   `ORPHANED`
-   `REVERSED`
-   `RECONCILIATION_REQUIRED`

Do not use `COMPLETED` as a synonym for a deposit observed once.

## 7.3 Duplicate and late observations

-   Duplicate indexer event must not create a duplicate deposit.
-   Replayed block must not double-count value.
-   Late receipt must update the existing deposit.
-   Reorg must reverse provisional credit/state according to the
    configured ledger model.
-   If a previously confirmed deposit becomes non-canonical under the
    network policy, record reversal and trigger reconciliation.
-   Do not silently erase customer-visible history.

## 7.4 Reconciliation

Implement scheduled and operator-triggered reconciliation:

-   Compare indexer observations with COFFER deposit records.
-   Detect missing deposits.
-   Detect duplicate records.
-   Detect block hash mismatches.
-   Detect transaction receipt status changes.
-   Detect orphaned records.
-   Produce a report with discrepancy type and evidence.
-   Allow controlled reprocessing with audit.
-   Do not permit an operator to edit observed chain evidence manually.

------------------------------------------------------------------------

# 8. Balance and spendable amount

## 8.1 Balance types

For native assets, expose:

-   Observed chain balance.
-   Pending outgoing reservations.
-   Estimated spendable balance.
-   Last indexed block number/hash.
-   Last balance fetch timestamp.
-   Data source/provider.
-   Freshness state.

Do not conflate observed on-chain balance with internal accounting or
available-to-spend amount.

## 8.2 Balance sources

-   Use RPC `eth_getBalance` for current address balance.
-   Use indexer data for historical deposit/transaction observations.
-   Use COFFER transaction records for pending spend reservations.
-   Reconcile discrepancies between RPC and indexer.
-   Expose source and freshness in API responses.

## 8.3 Spendable amount

A safe native spendable calculation must consider:

-   Observed balance.
-   Pending outgoing transfers/reservations.
-   Transfer amount.
-   Estimated network fee.
-   Fee ceiling.
-   Any configured reserve/minimum operational balance.

Use integer base units only.

If balance is stale or pending reservations cannot be reconciled, fail
closed or return a non-spendable state. Do not present an estimated
amount as guaranteed spendable.

## 8.4 Balance freshness

Define configurable freshness thresholds per network. Example states:

-   `FRESH`
-   `STALE`
-   `UNKNOWN`
-   `UNAVAILABLE`

The UI must display the last update time/block and must not silently
show stale values as live.

------------------------------------------------------------------------

# 9. Canonical transaction intent

## 9.1 Purpose

Persist immutable business intent before constructing/signing a
transaction.

The transaction intent is the authoritative COFFER business request. A
transaction hash is not a substitute for the intent record.

## 9.2 Required fields

-   Transaction intent ID.
-   Tenant/workspace ID.
-   Initiating user/API principal.
-   Source wallet/address.
-   Destination address.
-   Network ID.
-   Native asset ID.
-   Amount in base units.
-   External business reference.
-   Idempotency key.
-   Metadata.
-   Canonical payload fingerprint.
-   Transaction type.
-   Fee ceiling and quote reference.
-   Status.
-   Created/updated timestamps.
-   Version number.

## 9.3 Immutability

Once the transaction reaches preflight/authorization:

-   Any change to sender, recipient, amount, network, asset, nonce,
    transaction type or fee ceiling must invalidate prior
    serialization/digest and any signing grant.
-   Material changes create a new immutable intent version or a new
    intent according to the defined domain model.
-   Never mutate the signed payload in place.
-   Record every transition and change reason.
-   Store the canonical fingerprint and exact serialized transaction
    evidence.

## 9.4 Idempotency

-   Require idempotency key for transfer creation.
-   Scope key by tenant and operation type.
-   Same key + same canonical request returns existing intent/result.
-   Same key + changed payload returns conflict.
-   Database uniqueness must enforce this under concurrency.
-   A retry must not create a second transfer or second uncontrolled
    signature.

## 9.5 External references

If external business reference is supported:

-   Define tenant-scoped uniqueness.
-   Validate length/format.
-   Prevent one tenant from retrieving another tenant's intent by
    reference.
-   Preserve the reference through transaction, webhook and
    reconciliation records.

------------------------------------------------------------------------

# 10. Preflight and fee estimation

## 10.1 Preflight purpose

Preflight rejects malformed, unsupported, stale or unaffordable native
transfers before signing.

Validate:

-   Caller identity and tenant ownership.
-   Wallet belongs to tenant and is active.
-   Wallet key reference is active.
-   Network is enabled.
-   RPC chain ID matches.
-   Destination address is valid.
-   Destination is not a prohibited contract interaction path.
-   Native asset is enabled.
-   Amount is positive and valid in base units.
-   Balance and spendable amount are sufficiently fresh.
-   Pending outgoing reservations are included.
-   Nonce is available and safely reserved.
-   Fee quote is valid and not expired.
-   Total spend is within configured fee/amount ceiling.
-   Transaction data is empty.
-   Transaction is not contract creation.
-   No unsupported transaction type or chain feature is requested.

## 10.2 Fee quote

Return:

-   Network ID.
-   Transaction type.
-   Gas limit estimate.
-   Fee model.
-   `gasPrice` or EIP-1559 fee fields.
-   Estimated fee in base units.
-   Maximum fee in base units.
-   Quote creation time.
-   Expiry time.
-   RPC/provider source.
-   Quote ID.

A fee quote is an estimate, not a guarantee of inclusion or final cost.

## 10.3 Fee ceilings

-   Enforce user-specified maximum fee where supplied.
-   Enforce tenant/system fee ceilings.
-   Reject fee quote above the ceiling.
-   Do not automatically raise the ceiling.
-   Re-estimate if the quote expires.
-   Any changed fee fields invalidate the previous digest and grant.

## 10.4 Max spendable

For native transfer:

`maxSpendable = observedBalance - pendingReservations - estimatedMaximumFee - configuredReserve`

Calculate with integer base units. Return a decimal string. If the
result is zero or negative, the wallet cannot create a spendable
transfer under current conditions.

------------------------------------------------------------------------

# 11. Nonce reservation and replacement handling

## 11.1 Nonce manager

Implement a concurrency-safe nonce manager per network + sender address.

Responsibilities:

-   Read confirmed and pending nonce from RPC.
-   Maintain COFFER reservations.
-   Prevent duplicate nonce assignment.
-   Reconcile reservations with submitted transactions.
-   Track replacement attempts.
-   Recover abandoned reservations.
-   Handle RPC disagreement safely.

## 11.2 Reservation lifecycle

Suggested states:

-   `RESERVED`
-   `ASSIGNED`
-   `SIGNED`
-   `SUBMITTED`
-   `MINED`
-   `REPLACED`
-   `RELEASED`
-   `EXPIRED`
-   `RECONCILIATION_REQUIRED`

Persist nonce reservations in the primary COFFER database. Use
transactions/locking/unique constraints to prevent concurrent workers
assigning the same nonce to multiple active intents.

## 11.3 Replacement and dropped transactions

-   Track all transaction hashes associated with one nonce/intent.
-   Detect replacement transactions.
-   Distinguish fee-bumped replacement from unrelated external
    transaction.
-   Only permit fee bump if the chain supports it and the replacement
    remains within the original authorized fee ceiling.
-   A replacement that changes recipient/value/chain or other material
    fields requires a new intent and new authorization.
-   Do not assume an RPC provider's "pending" view is complete.
-   Mark a transaction `DROPPED` only with defined evidence and
    reconciliation rules.
-   Do not release a nonce merely because a broadcast call timed out.

------------------------------------------------------------------------

# 12. Transaction state machine

## 12.1 Required states

Implement the states from the source specification:

-   `CREATED`
-   `PENDING_APPROVAL`
-   `REJECTED`
-   `QUEUED`
-   `SIGNING`
-   `SIGNED`
-   `BROADCASTING`
-   `SUBMITTED`
-   `CONFIRMING`
-   `COMPLETED`
-   `FAILED`
-   `CANCELLED`
-   `DROPPED`
-   `BLOCKED`
-   `FROZEN`

Part 4 will provide the full policy and multi-user approval engine.
Preserve the state seam now.

## 12.2 Transition rules

Create an explicit transition table and central transition service.

Examples:

-   `CREATED -> QUEUED` only after preflight and applicable
    authorization gate.
-   `CREATED -> PENDING_APPROVAL` when approval is required.
-   `PENDING_APPROVAL -> REJECTED` when rejected.
-   `PENDING_APPROVAL -> QUEUED` only after required approvals are
    complete.
-   `QUEUED -> SIGNING` only when all signing prerequisites are valid.
-   `SIGNING -> SIGNED` only after signer result and independent
    verification.
-   `SIGNED -> BROADCASTING` after exact payload validation.
-   `BROADCASTING -> SUBMITTED` after broadcast evidence is recorded.
-   `SUBMITTED -> CONFIRMING` after canonical chain inclusion is
    observed.
-   `CONFIRMING -> COMPLETED` only after configured
    confirmation/finality rule.
-   Any state may transition to `BLOCKED`/`FROZEN` only through explicit
    authorized emergency controls.
-   `DROPPED`, `CANCELLED` and `FAILED` require documented evidence and
    permitted transition rules.

Do not implement a generic "set status" endpoint.

## 12.3 Immutable transition history

Each transition records:

-   Transaction intent ID.
-   Previous state.
-   New state.
-   Actor or system component.
-   Timestamp.
-   Reason code.
-   Correlation ID.
-   Evidence reference.
-   Payload fingerprint/version.

Reject illegal transitions. Every state change must be auditable.

------------------------------------------------------------------------

# 13. MPC signing and broadcast integration

## 13.1 Signing prerequisites

Before signing, verify:

-   Intent belongs to tenant.
-   Wallet and key are active.
-   Network and chain ID match.
-   Transaction payload is immutable.
-   Destination and value match the intent.
-   Nonce is reserved.
-   Fee fields are within the approved ceiling.
-   Preflight is current.
-   Required policy/approval gate has passed.
-   No emergency freeze applies.
-   Signing grant binds exact digest, key, wallet, network, intent, fee
    ceiling, session and expiry.

Part 4 supplies the institutional policy/approval system. Until then,
use only a restrictive testnet-only gate that cannot be enabled for
mainnet.

## 13.2 Exact signing flow

1.  Load immutable transaction intent/version.
2.  Load reserved nonce and current fee quote.
3.  Build unsigned native EVM transaction.
4.  Serialize it using the selected transaction type.
5.  Calculate exact signing digest.
6.  Verify canonical transaction fingerprint.
7.  Request transaction-bound grant from the authorization boundary.
8.  Submit signing request through `coffer-signer-gateway`.
9.  MPCIUM signs through the Part 2 provider.
10. Verify returned signature independently.
11. Recover signer address and compare with wallet address.
12. Attach signature without modifying transaction fields.
13. Serialize signed raw transaction.
14. Recompute local transaction hash.
15. Persist signed payload evidence safely.
16. Broadcast raw transaction.
17. Compare returned RPC hash with local hash.
18. Persist submission evidence and transition state.

No public API may call MPCIUM directly.

## 13.3 Broadcast ambiguity

A timeout from `eth_sendRawTransaction` does not prove the transaction
was not accepted.

On ambiguous result:

-   Query by locally computed transaction hash.
-   Query relevant sender/nonce state.
-   Check alternate healthy RPC provider where safe.
-   Reconcile before rebroadcast.
-   Rebroadcast only the exact same signed raw transaction when the
    operation is safe to retry.
-   Do not create a new signature/nonce automatically.

## 13.4 Receipt validation

When a transaction is mined:

-   Verify transaction hash.
-   Verify block hash and block number.
-   Verify sender, recipient, value and nonce.
-   Verify receipt status.
-   Verify the transaction is in the canonical block.
-   Track confirmations/finality.
-   Handle reorg by reverting provisional state and reconciling.

A successful RPC response alone is not confirmation.

------------------------------------------------------------------------

# 14. Webhook event foundation

Part 1 created the transactional outbox foundation. Part 4 expands
customer webhook management and compatibility. Part 3 must publish
durable events from committed business state.

## 14.1 Event types

Define versioned event names such as:

-   `wallet.balance.updated`
-   `deposit.detected`
-   `deposit.confirming`
-   `deposit.confirmed`
-   `deposit.reversed`
-   `transaction.created`
-   `transaction.pending_approval`
-   `transaction.rejected`
-   `transaction.signing`
-   `transaction.signed`
-   `transaction.submitted`
-   `transaction.confirming`
-   `transaction.completed`
-   `transaction.failed`
-   `transaction.dropped`

Use a consistent naming convention and document payload versions.

## 14.2 Event delivery requirements

-   Write outbox event in the same database transaction as the business
    state change.
-   Deliver asynchronously.
-   Use tenant-scoped webhook destinations configured through the
    approved API.
-   Sign payloads with HMAC using per-endpoint secrets.
-   Include event ID, timestamp and version.
-   Provide replay protection.
-   Retry with bounded exponential backoff.
-   Record delivery attempts and response status.
-   Support dead-letter state.
-   Support controlled manual replay.
-   Do not allow replay to duplicate business effects.
-   Redact secrets and sensitive internal metadata.

Part 4 will implement the full webhook endpoint management and operator
UI.

------------------------------------------------------------------------

# 15. APIs

Adapt paths to the existing Part 1 conventions. Do not create duplicate
route families.

## 15.1 Networks

-   `GET /v1/networks`
-   `GET /v1/networks/:networkId`
-   `GET /v1/networks/:networkId/health`

Only expose enabled networks to tenant-facing callers. Privileged
operators may see disabled/degraded network details.

## 15.2 Assets

-   `GET /v1/networks/:networkId/assets`
-   `GET /v1/assets/:assetId`

Only native assets are enabled for transfers in this part.

## 15.3 Wallet balances and deposits

-   `GET /v1/wallets/:walletId/balances`
-   `GET /v1/wallets/:walletId/deposits`
-   `GET /v1/deposits/:depositId`

Responses must include network, asset, base-unit amount, display amount,
source, block evidence and freshness/confirmation status.

## 15.4 Transfer intents

-   `POST /v1/transactions`
-   `GET /v1/transactions`
-   `GET /v1/transactions/:transactionId`
-   `POST /v1/transactions/:transactionId/preflight`
-   `POST /v1/transactions/:transactionId/fee-quote`
-   `POST /v1/transactions/:transactionId/submit` only if the existing
    product flow requires an explicit submission action and all gates
    are passed.

Never expose a public endpoint that accepts arbitrary raw signed
transactions for custody wallets.

## 15.5 Operator APIs

-   Network/provider health.
-   Indexer status/checkpoint.
-   Rescan request.
-   Reconciliation report.
-   Transaction evidence and transition history.
-   Nonce reservation diagnostics.

Rescan and operational endpoints require dedicated permissions and
audit.

------------------------------------------------------------------------

# 16. React console requirements

Build real pages connected to the APIs:

1.  Network list and network health.
2.  Native asset list.
3.  Wallet detail with addresses.
4.  Native balance view with freshness.
5.  Deposit history and confirmation timeline.
6.  Transaction list with filters.
7.  Create native transfer form.
8.  Preflight and fee quote review.
9.  Transaction detail with immutable lifecycle timeline.
10. Operator indexer health/checkpoint view.
11. Reconciliation report and rescan controls.

UX requirements:

-   Clearly show the selected network and chain ID.
-   Display native asset amount and fee separately.
-   Display stale/unavailable balance state.
-   Display fee quote expiry.
-   Display pending/confirming/finalized status accurately.
-   Show transaction hash only after it exists.
-   Do not label `SUBMITTED` as completed.
-   Do not show token transfer, contract interaction, contract
    deployment or arbitrary calldata actions.
-   Do not show a "send max" amount unless fees and reservations have
    been included.
-   Require explicit review of destination, network, amount and fee
    ceiling before signing.

------------------------------------------------------------------------

# 17. Data model and migrations

Adapt existing Part 1/2 models. Do not duplicate them.

## 17.1 Primary `coffer_db` entities

Add or extend:

-   `Network`
-   `RpcProvider`
-   `NativeAsset`
-   `TransactionIntent`
-   `TransactionIntentVersion` or equivalent immutable snapshot
-   `TransactionStateTransition`
-   `FeeQuote`
-   `NonceReservation`
-   `BroadcastAttempt`
-   `Deposit`
-   `BalanceSnapshot`
-   `ReconciliationJob`
-   `ReconciliationFinding`
-   `OutboxEvent` extensions as needed

Keep existing:

-   Tenant/workspace.
-   Vault account.
-   Wallet/address.
-   MPC key reference.
-   Signer operation.
-   Audit.
-   Idempotency.
-   Outbox.

## 17.2 Separate indexer database entities

Use an independent schema/database for:

-   `IndexedNetwork`
-   `IndexedBlock`
-   `IndexedTransaction`
-   `IndexedReceipt`
-   `AddressObservation`
-   `IndexerCheckpoint`
-   `IndexerCursor`
-   `ReorgEvent`
-   `RescanJob`

Choose indexes and unique constraints based on actual query patterns and
chain identity. Keep the indexer schema independent from tenant business
tables wherever possible.

## 17.3 Migration requirements

-   Migrations must be repeatable in a fresh environment.
-   Do not reset existing data.
-   Do not make indexer migration depend on `coffer_db`.
-   Document separate database creation and migration commands.
-   Test backup/restore independently for both databases.
-   Verify tenant isolation for all business-facing records.

------------------------------------------------------------------------

# 18. Testing requirements

## 18.1 Network/RPC tests

-   Wrong chain ID.
-   RPC timeout.
-   RPC rate limit.
-   Provider failover.
-   Provider disagreement on block hash.
-   Provider returns malformed response.
-   Fee method unavailable.
-   Stale RPC response.
-   RPC secret redaction.

## 18.2 Amount/address tests

-   Invalid EVM address.
-   Bad checksum according to configured policy.
-   Wrong network context.
-   Zero/negative amount.
-   Excess decimal precision.
-   Very large base-unit amount.
-   BigInt serialization.
-   Overflow/rejection.
-   No floating-point arithmetic.

## 18.3 Indexer tests

-   Native inbound transfer detection.
-   Outgoing transaction classification.
-   Duplicate block/event.
-   Duplicate transaction observation.
-   Indexer restart.
-   Partial block processing.
-   Checkpoint resume.
-   Reorg detection.
-   Common ancestor rewind.
-   Orphaned deposit rollback.
-   Rescan.
-   RPC outage and recovery.
-   Database isolation test proving indexer cannot connect to
    `coffer_db`.

## 18.4 Transaction tests

-   Idempotent creation.
-   Same idempotency key with changed payload.
-   Concurrent nonce reservation.
-   Pending nonce disagreement.
-   Insufficient balance.
-   Stale balance.
-   Expired fee quote.
-   Fee above ceiling.
-   Unsupported transaction type.
-   Non-empty calldata rejected.
-   Contract creation rejected.
-   Wrong chain ID rejected.
-   Changed transaction invalidates digest/grant.
-   Invalid MPC signature rejected.
-   Recovered signer mismatch rejected.
-   Raw transaction hash mismatch rejected.
-   Broadcast accepted.
-   Broadcast timeout ambiguity.
-   Receipt failure.
-   Dropped/replaced transaction.
-   Confirmation progression.
-   Reorg after provisional inclusion.

## 18.5 End-to-end testnet

Use test-only Sepolia wallets and test funds.

Prove:

1.  Existing Part 2 MPC wallet address is selected.
2.  Network/RPC chain ID is verified.
3.  Native balance is observed.
4.  Native inbound transfer is indexed.
5.  Deposit is detected and confirmation state progresses.
6.  Native transfer intent is created.
7.  Preflight and fee quote pass.
8.  Nonce is reserved once.
9.  Exact transaction digest is created.
10. Grant is validated.
11. Real MPCIUM-backed signature is produced.
12. Signature is independently verified.
13. Raw transaction is broadcast.
14. RPC transaction hash matches local hash.
15. Receipt and confirmations are observed.
16. Transaction reaches configured completion state.
17. Outbox event is delivered.
18. Reconciliation matches chain evidence.

No mainnet funds or production keys may be used for this test.

------------------------------------------------------------------------

# 19. Part 3 execution checklist

## Foundation and network

-   [x] Verify Part 1 and Part 2 exit reports.
-   [x] Run all existing regression tests (91/91 passing).
-   [x] Inspect existing EVM library/dependency versions (viem v2.21+).
-   [x] Implement network registry (`NetworkRegistry` with 4 EVM networks).
-   [x] Configure Ethereum Sepolia chain ID `11155111`.
-   [x] Implement RPC provider management and health (`RpcClient` with `eth_chainId` validation and failover).
-   [x] Implement native asset registry (`NativeAsset` model and integer metadata).
-   [x] Implement integer base-unit amount handling (BigInt / wei, zero floating-point arithmetic).
-   [x] Add network readiness gate (status verification and RPC health).

## EVM adapter

-   [x] Implement EVM address validation (EIP-55 checksum, 20-byte validation).
-   [x] Implement native transfer construction only (pure EOA transfers).
-   [x] Reject non-empty calldata and contract creation (strictly requires `0x` calldata, rejects empty `to`).
-   [x] Implement fee estimation and quote expiry (EIP-1559 and legacy fee quotes with TTL).
-   [x] Implement exact transaction serialization/digest (Keccak-256 canonical hashing).
-   [x] Implement signature attachment and independent verification (recovers address via viem).
-   [x] Verify recovered signer address (matches wallet's expected EOA address).
-   [x] Implement raw transaction hash and broadcast (local hash recomputation asserted against RPC).
-   [x] Add chain-specific test vectors (SECP256K1 test vectors in `part3_evm_adapter.test.js`).

## Indexer and deposits

-   [x] Create separate `coffer_indexer_db` (Port 3307 with isolated schema).
-   [x] Add startup guard against primary DB reuse (`assertDatabaseSeparation`).
-   [x] Implement block/transaction indexing (ingestion of blocks into `coffer_indexer_db`).
-   [x] Implement address matching (detects wallet addresses and syncs into `coffer_db.Deposit`).
-   [x] Implement checkpoints/cursors (`IndexerCheckpoint` and `IndexerCursor`).
-   [x] Implement native deposit detection (`Deposit` model with confirmation counts).
-   [x] Implement confirmation/finality state (`DETECTED -> CONFIRMING -> CONFIRMED -> FINALIZED`).
-   [x] Implement reorg rollback/replay (common ancestor rewind marks orphaned deposits).
-   [x] Implement rescan and reconciliation (reconciliation report endpoint & service).
-   [x] Verify restart and duplicate suppression (idempotent block indexing).

## Balances and transactions

-   [x] Implement native balance snapshots (`BalanceSnapshot` model and freshness state).
-   [x] Implement freshness/source metadata (`FRESH`, `STALE`, `UNKNOWN`).
-   [x] Implement spendable amount with pending reservations and fees (`calculateSpendable`).
-   [x] Implement immutable transaction intents (`TransactionIntent` with idempotency).
-   [x] Implement idempotency and external references (`idempotencyKey` and `externalTxId`).
-   [x] Implement preflight and fee quote (`/v1/transactions/:id/preflight` & `/fee-quote`).
-   [x] Implement nonce reservation/reconciliation (`NonceManager` with collision backoff retry).
-   [x] Implement transaction state machine and immutable history (`TransactionStateTransition`).
-   [x] Integrate Part 2 signer gateway and exact grants (transaction-bound authorization grants).
-   [x] Implement broadcast and receipt validation (RPC broadcast and local hash matching).
-   [x] Implement replacement/dropped handling within supported rules.

## UI, events and verification

-   [x] Implement network/asset pages (`Networks`, `AssetsView` with multi-network selector).
-   [x] Implement wallet balance/deposit pages (`Vaults`, `Transfers` with deposit tracking).
-   [x] Implement native transfer review and transaction timeline (`TransferModal` with preflight).
-   [x] Implement indexer health/rescan/reconciliation operator pages (`Indexer` API & telemetry).
-   [x] Publish outbox-backed versioned events (`OutboxEvent` with transaction and deposit events).
-   [x] Run RPC, amount, address and reorg tests (6 RPC tests, 5 reorg tests passing).
-   [x] Run nonce concurrency and idempotency tests (3 concurrency tests passing).
-   [x] Run signature and transaction serialization tests (7 adapter tests passing).
-   [x] Complete Sepolia end-to-end test (4/4 E2E tests passing).
-   [x] Run all Part 1/2 regression tests (100% passing across 91 tests).

------------------------------------------------------------------------

# 20. Part 3 exit gate --- evidence required

Part 3 is complete only when evidence proves:

1.  Ethereum Sepolia chain ID is validated from the configured RPC.
2.  Native asset metadata and integer base-unit handling are correct.
3.  EVM address validation and public-key/address vectors pass.
4.  Indexer uses a separate database and cannot connect to `coffer_db`.
5.  Indexer resumes from checkpoint without missed/double-counted
    events.
6.  Native deposits are detected with transaction/block evidence.
7.  Confirmation progression is correct.
8.  Reorg rollback and replay are tested.
9.  Balance response includes source and freshness.
10. Spendable amount accounts for pending reservations and fees.
11. Immutable transaction intent and idempotency tests pass.
12. Concurrent requests cannot reserve the same nonce.
13. Fee quotes expire and fee ceilings are enforced.
14. Arbitrary calldata and contract creation are rejected.
15. Exact EVM transaction serialization and digest vectors pass.
16. Real MPCIUM-backed signing passes through the Part 2 signer gateway.
17. Signature independently verifies and recovers the expected wallet
    address.
18. Broadcast hash matches the locally computed hash.
19. Receipt, confirmations and finality state are evidence-based.
20. No transaction bypasses the signer authorization boundary.
21. Outbox events are durable, signed and retry-safe.
22. Part 1 and Part 2 regression suites pass.

------------------------------------------------------------------------

# 21. Required Part 3 completion report

Return:

``` text
COFFER — PART 3 COMPLETION REPORT

1. Part 1 and Part 2 regression results
2. Enabled networks and exact chain IDs
3. RPC providers, health and failover test evidence
4. Native asset registry and amount representation
5. EVM adapter/library and pinned version
6. Native transaction serialization/digest test vectors
7. Signature verification and signer recovery evidence
8. Indexer process and isolated database configuration
9. Evidence that indexer DB is not coffer_db
10. Indexed block/checkpoint and restart evidence
11. Native deposit detection and confirmation results
12. Reorg rollback/replay and rescan results
13. Balance freshness and spendable calculation evidence
14. Transaction intent schema and idempotency tests
15. Nonce reservation/concurrency evidence
16. Fee estimation and ceiling tests
17. Transaction state machine and transition history
18. Real MPCIUM signing operation evidence
19. Broadcast transaction hash and receipt evidence
20. Webhook/outbox event types and delivery test
21. Files created/modified and migrations
22. Commands to run API, worker and indexer
23. Environment variables and secret references required
24. Known limitations and disabled features
25. Part 3 exit-gate checklist with evidence
```

Do not include private keys, MPC shares, RPC secrets or raw sensitive
signer payloads.

------------------------------------------------------------------------

# 22. Explicit exclusions and hand-off to Part 4

Do not implement in Part 3:

-   Smart contracts or contract wallets.
-   Contract deployment or arbitrary contract calls.
-   Token transfers, token approvals or token mint/burn.
-   DeFi, dApp, staking or WalletConnect.
-   Bitcoin or Solana transaction execution.
-   TRON, Cosmos or other deferred networks.
-   Full institutional policy engine and multi-user approval UI.
-   Mainnet withdrawals.
-   Fireblocks advanced features not assigned to this part.

Part 3 hands Part 4:

-   Network and native asset registry.
-   Wallet balance/deposit evidence.
-   Immutable transaction intent and payload fingerprint.
-   Fee quote and nonce reservation.
-   Explicit transaction state machine.
-   Exact transaction signing grant seam.
-   MPCIUM-backed signing and broadcast evidence.
-   Durable transaction/deposit events.

**Next document:**
`COFFER_PART_04_POLICY_APPROVALS_AND_FIREBLOCKS_API_COMPATIBILITY.md`.
Part 4 adds versioned policy evaluation, immutable-content approvals,
limits, emergency controls, customer webhooks and the evidence-backed
Fireblocks-compatible API surface. It must continue to exclude
smart-contract functionality.

------------------------------------------------------------------------

# 23. Source basis

This part follows the COFFER Five-Part AI Implementation Specification
and COFFER Digital Asset Custody Blueprint v0.5, especially:

-   Part 3 --- Core EVM custody and transaction engine.
-   Network registry and RPC management.
-   Asset registry and EVM adapter.
-   Independent indexer and isolated indexer database.
-   Deposit detection, confirmations, reorg and rescan.
-   Canonical transaction intent and preflight.
-   Transaction state machine.
-   Signing, verification, broadcast and nonce replacement.
-   Wallet/transaction UI and outbox-backed events.

The no-smart-contract restriction in Section 0 is an explicit COFFER
implementation constraint and overrides broader token/contract
capabilities mentioned in the source blueprint. Where the source does
not specify an exact schema, enum, API response or provider behavior,
inspect the existing code and authoritative network/library
documentation; do not invent compatibility claims.

**END OF PART 3**

# 18. Revision 1.1 --- multi-network EVM support and test environments

This revision updates Part 3 to align with Part 2 Revision 1.1. If any
earlier section implies that a wallet or MPC key belongs to exactly one
EVM network, this revision takes precedence.

## 18.1 EVM network rollout matrix

Part 3 must implement these four EVM network configurations as separate
network records:

  Blockchain        Environment   Network                     EVM chain ID
  ----------------- ------------- ------------------------- --------------
  Ethereum          Mainnet       Ethereum Mainnet                       1
  Ethereum          Testnet       Sepolia                         11155111
  BNB Smart Chain   Mainnet       BNB Smart Chain Mainnet               56
  BNB Smart Chain   Testnet       BNB Smart Chain Testnet               97

These are four distinct network environments, not four separate wallet
types. Store the chain ID as an integer/decimal-safe value and validate
it against the configured network identity. Do not rely on a user-
supplied display name or RPC URL to identify a network.

Solana and TRON are part of COFFER's overall target chain scope, but
their chain-specific address derivation, transaction construction,
signing and indexing are not implemented by this EVM-focused Part 3.
They remain gated for their dedicated implementation work.

## 18.2 Network registry and configuration

The network registry must support multiple EVM networks simultaneously.
At minimum, each network record must contain:

-   Stable COFFER `networkCode` and display name.
-   Blockchain family and environment (`MAINNET` or `TESTNET`).
-   EVM `chainId`.
-   Native asset symbol, name and decimals.
-   One or more RPC provider configurations with priority and health
    status.
-   Explorer base URL.
-   Confirmation/finality policy.
-   Transaction type and fee-model capabilities.
-   Indexer enablement and synchronization status.
-   Operational status (`DISABLED`, `TESTING`, `ACTIVE`, `DEGRADED`).
-   Creation/update metadata and configuration version.

Initial stable network codes:

-   `ethereum-mainnet`
-   `ethereum-sepolia`
-   `bnb-mainnet`
-   `bnb-testnet`

Do not store provider secrets in frontend configuration. Resolve RPC
credentials on the backend from the secret-management/configuration
layer. Redact credentials from logs, error responses and audit payloads.

Network configuration changes must be audited and versioned. Changing an
RPC provider must not silently change the network identity or chain ID.
On startup and periodically, verify the RPC-reported chain ID against
the configured chain ID. Mark a mismatched endpoint unhealthy and
prevent transaction construction or broadcasting through it.

## 18.3 Multi-network wallet and address behavior

A wallet is a logical custody object and can have network-specific
address associations. For EVM networks, the same secp256k1 public key
normally produces the same EVM address on Ethereum Mainnet, Sepolia, BNB
Smart Chain Mainnet and BNB Smart Chain Testnet.

COFFER must therefore:

-   Reuse the verified EVM public-key/address association across these
    networks where the key derivation and signing capability checks
    pass.
-   Create a distinct wallet-network/address association for every
    enabled network.
-   Keep balances, transaction history, pending transactions, nonce
    state, fee estimates, confirmations and indexer cursors separate for
    each network.
-   Never assume that an address having a balance on one network has the
    same balance or transaction history on another.
-   Never create a new MPC key solely because the user adds another
    compatible EVM network, unless tenant policy or an explicit custody
    request requires key separation.
-   Bind every transaction to one exact network record and chain ID.

A matching address string across networks is expected for the same
public key; it is not a reason to merge their network state.

## 18.4 Database and migration requirements

Review the existing Part 3 Prisma schema and make the following
relationships explicit:

-   `Network` has many `WalletAddress` associations.
-   `Wallet` has many network-specific address associations.
-   Each EVM `WalletAddress` references the MPC key/derivation record
    that produced its public key.
-   `Transaction` references exactly one `Network`.
-   `BalanceSnapshot` references exactly one `Network`, wallet/address
    and asset.
-   `NonceState` is scoped by network and address.
-   `IndexerCursor` is scoped by network and indexed contract-free
    account activity stream.
-   `RpcProvider` belongs to exactly one network configuration.

Required uniqueness and isolation:

-   Unique `(networkId, normalizedAddress)` for address associations.
-   Unique `(networkId, transactionHash)` for observed transactions.
-   Unique `(networkId, address, nonce)` for EVM nonce tracking where
    applicable.
-   Unique `(networkId, walletAddressId, assetId, snapshotBlockNumber)`
    for balance snapshots, adjusted to the actual schema.
-   Indexer cursors and reorg state must never be shared across
    networks.

Use additive migrations. Preserve existing wallet, address, transaction
and balance records. If the existing schema stores one `networkId`
directly on `Wallet`, migrate it into the network-association model
without losing data. Do not drop or rewrite production data as part of
the migration. Add a documented compatibility period if existing
application code still reads the old field.

## 18.5 Transaction construction and chain binding

Every transaction intent must contain immutable network identity:

-   `networkId`
-   `networkCode`
-   `chainId`
-   `environment`
-   sender address
-   recipient address
-   native asset identifier
-   amount in integer base units
-   nonce
-   transaction type
-   fee parameters
-   expiry/deadline where applicable
-   policy and approval references
-   idempotency key

The transaction's signing digest and authorization grant must bind the
exact EVM chain ID and network ID. The backend must derive the chain ID
from trusted network configuration and validate it against the RPC
endpoint. Do not accept a client-supplied chain ID as authoritative.

For EIP-155 legacy transactions and typed EIP-2718 transactions, ensure
the chain identity is correctly included in the signed payload. Reject a
transaction whose serialized chain ID differs from the selected network.
Verify the recovered signer address against the expected wallet address
before broadcasting.

A Sepolia-authorized transaction must not be accepted by the Ethereum
Mainnet signer/broadcaster path. The same isolation applies between BNB
Testnet and BNB Mainnet.

## 18.6 RPC, nonce, fee and broadcast isolation

Each network must have independent:

-   RPC provider pool and health checks.
-   Chain ID verification.
-   Nonce lookup and reservation.
-   Fee estimation and fee policy.
-   Pending transaction tracking.
-   Broadcast/rebroadcast handling.
-   Confirmation thresholds and finality assessment.
-   Block-height and indexer cursors.
-   Reorg detection and reconciliation.
-   Rate limits and provider failover configuration.

Never use a nonce fetched from Ethereum Mainnet to construct a Sepolia
transaction, or a BNB Mainnet nonce for BNB Testnet. Never fall back
from a failed testnet RPC to a mainnet RPC (or vice versa).

Provider failover is permitted only between endpoints configured for the
same network identity and verified chain ID. If all providers for a
network are unhealthy or disagree on chain identity, pause signing and
broadcasting for that network and surface a clear operational incident.

## 18.7 Native asset and balance isolation

Part 3 remains limited to native-asset EOA operations. It does not add
ERC-20, BEP-20, token contract, NFT or arbitrary contract-call support.

Maintain independent native-asset metadata and balances:

-   Ethereum Mainnet: ETH.
-   Sepolia: test ETH.
-   BNB Smart Chain Mainnet: BNB.
-   BNB Smart Chain Testnet: test BNB.

Use integer base units for all amounts. Do not use floating-point
arithmetic for balances, transaction values or fees. The UI must
identify the selected network and clearly distinguish test funds from
production funds.

A wallet overview may aggregate balances across networks only if each
balance remains explicitly labeled by network and asset. Do not present
a combined total as spendable funds unless the product clearly
communicates that the values are on different networks and are not
fungible or interchangeable.

## 18.8 Frontend requirements

Add a visible network selector with clear environment labels:

-   Ethereum Mainnet
-   Ethereum Sepolia --- Testnet
-   BNB Smart Chain Mainnet
-   BNB Smart Chain Testnet

The selected network must consistently scope:

-   Wallet address and QR/payment details.
-   Native balance and spendable balance.
-   Transaction list and transaction detail.
-   Deposit activity and confirmation status.
-   Send form, fee estimate and nonce-related errors.
-   Explorer links and block/transaction references.

Display a persistent testnet indicator when a test environment is
selected. Before a mainnet transfer, show the production network name
and require the configured confirmation step. Do not rely on color alone
to distinguish environments.

The UI must never silently switch networks after an RPC error. If the
selected network is unavailable, show the failure and keep the current
network selection unchanged.

## 18.9 Revised API behavior

All wallet, balance, transaction, deposit and network endpoints must
resolve an explicit network context. Use the existing Part 3 route
conventions, but ensure each operation is scoped by a stable network
identifier or an unambiguous network-specific resource.

Examples of required behavior (not a mandate to change route naming):

-   List supported networks and their operational status.
-   List a wallet's addresses grouped by network.
-   Read a wallet balance for one exact network.
-   Read transaction history for one exact network.
-   Estimate fees using the selected network's RPC providers.
-   Create a native transfer intent for one exact network.
-   Read transaction status using both network identity and transaction
    identifier.
-   Read deposit activity and confirmation status for one exact network.

Do not look up a transaction hash globally without network context. The
same transaction hash format can exist on different EVM networks.

## 18.10 Acceptance tests added by this revision

Add automated tests proving:

1.  All four EVM network records are configured with the correct chain
    IDs and environment labels.
2.  RPC endpoints reporting a different chain ID are rejected.
3.  A wallet can have distinct associations for Ethereum Mainnet,
    Sepolia, BNB Mainnet and BNB Testnet while reusing the same verified
    EVM address where appropriate.
4.  Balances and transaction histories are isolated by network.
5.  Nonce reservations are isolated by network and sender address.
6.  Fee estimates are fetched from the selected network only.
7.  A Sepolia transaction cannot be signed or broadcast as an Ethereum
    Mainnet transaction.
8.  A BNB Testnet transaction cannot be signed or broadcast as a BNB
    Mainnet transaction.
9.  RPC failover never crosses network boundaries.
10. Reorg reconciliation and confirmation thresholds are applied
    independently per network.
11. Explorer links are generated from the selected network
    configuration, not a hardcoded global explorer.
12. Existing transaction and balance regression tests continue to pass
    after additive migration.
13. ERC-20/BEP-20 transfers, arbitrary contract calls and contract
    deployment remain rejected by the Part 3 API and signer gateway.

## 18.11 Updated rollout and handoff

Implement and validate the EVM adapter against Ethereum Sepolia and BNB
Smart Chain Testnet first. Keep mainnet network records available for
configuration and read-only validation, but keep mainnet signing and
broadcasting disabled until the separate production readiness approval
is completed.

After testnet acceptance:

1.  Validate Ethereum Mainnet RPC identity and read-only indexing.
2.  Validate BNB Smart Chain Mainnet RPC identity and read-only
    indexing.
3.  Complete operational, security and approval gates before enabling
    mainnet signing/broadcasting.
4.  Preserve independent network configuration and state after
    activation.

Part 4 must apply policy and approval enforcement to all four EVM
network configurations. Policy decisions and signing grants must bind
the exact network ID, environment and chain ID. Part 5 owns the
chain-specific Bitcoin, Solana and TRON implementation gates.

**End of Revision 1.1**
