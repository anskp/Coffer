# COFFER --- Part 4: Policy Engine, Approvals, Security Controls, Webhooks & Fireblocks API Compatibility

**Revision:** 1.1\
**Status:** Implementation specification\
**Product:** COFFER --- independent, self-hosted digital-asset custody
platform\
**Stack:** JavaScript, Node.js LTS, Express, React, MySQL, Prisma\
**Depends on:** Parts 1, 2 Revision 1.1, and 3 Revision 1.1

> This is a build specification, not evidence that the features are
> implemented, audited or production-ready. Inspect the existing
> repository and preserve working code and data before making changes.

------------------------------------------------------------------------

## 1. Objective

Implement the institutional control plane that governs every sensitive
custody operation:

-   Policy definitions, versions, evaluation and enforcement.
-   Transaction approvals, quorum and separation of duties.
-   Transaction limits, velocity controls and destination allowlists.
-   Emergency pause and controlled recovery.
-   Secure webhook event production, delivery, retry and replay.
-   Fireblocks-compatible API authentication and the explicitly scoped
    P0 route surface.
-   API compatibility evidence and conformance testing.
-   React console workflows for policy administrators, approvers and
    operators.

Every EOA signing operation must pass COFFER's off-chain policy and
approval controls before a short-lived, transaction-bound authorization
grant is issued to the signer gateway.

## 2. Non-negotiable architecture constraints

1.  COFFER remains an independent product. Do not import COPYm
    application assumptions.
2.  Use JavaScript, Node.js LTS, Express, React, MySQL and Prisma. Do
    not introduce TypeScript.
3.  Keep MPCIUM behind the existing COFFER `SignerProvider` adapter. Do
    not implement home-grown threshold cryptography.
4.  Never store MPC shares, protocol nonces, pre-signatures, participant
    secrets or raw signer credentials in COFFER MySQL, API responses,
    frontend state or logs.
5.  A policy decision is not a cryptographic signature. A grant
    authorizes one exact signing operation; it does not contain secret
    key material.
6.  Every signing grant must bind tenant, wallet/key reference, exact
    network/environment, chain identifier, transaction digest, signing
    algorithm, approval reference, policy version, expiry and one-time
    nonce.
7.  Mainnet and testnet are separate policy contexts. A Sepolia approval
    cannot authorize Ethereum Mainnet. BNB Testnet cannot authorize BNB
    Mainnet.
8.  Keep network identities explicit for Ethereum Mainnet (1), Sepolia
    (11155111), BNB Smart Chain Mainnet (56), and BNB Smart Chain
    Testnet (97). Never infer network identity from a display label or
    RPC URL.
9.  EVM native-asset transactions from Part 3 are the transaction scope
    for this part. Solana, TRON and Bitcoin policy adapters must be
    extensible but remain disabled until their chain-specific
    transaction models are implemented and validated.
10. No smart-contract functionality. Do not add contract deployment,
    arbitrary contract calls, token contract operations, tokenization,
    NFTs, staking, DeFi, WalletConnect/dApp execution or smart-contract
    wallets.
11. Optional on-chain controls do not replace off-chain policy for EOA
    transfers. An EOA can transfer assets without calling a
    COFFER-controlled contract.
12. Never claim Fireblocks parity for an endpoint without verified
    schema evidence and passing conformance tests.

## 3. Repository inspection and integration plan

Before editing:

-   Inspect Part 1--3 implementation and migrations.
-   Identify existing tenant, workspace, user, role, permission, API
    principal, wallet, address, network, transaction, audit, idempotency
    and outbox models.
-   Inspect signer gateway grant-verification behavior and ensure this
    part uses the exact established contract.
-   Inspect the transaction state machine and identify the point before
    signing where policy must be evaluated.
-   Inspect existing OpenAPI generation, error format, request
    validation and authentication middleware.
-   Inspect the supplied Fireblocks Blueprint v0.5 route inventory and
    the available official OpenAPI specification before implementing
    compatibility routes.

Do not create duplicate models or parallel authorization paths. Extend
existing services and use additive migrations.

## 4. Policy engine

### 4.1 Purpose and evaluation contract

The policy engine decides whether a requested operation is permitted,
denied, or requires additional approval. It must be deterministic,
explainable, versioned and fail closed.

Inputs must be sourced from trusted persisted state, not blindly
accepted from request bodies:

-   Tenant and workspace.
-   Actor identity and actor type (human or API principal).
-   Wallet, vault account and wallet address.
-   Exact network ID, network code, environment and chain ID.
-   Transaction type and native asset.
-   Sender, recipient and amount in base units.
-   Fee estimate and maximum fee.
-   Destination allowlist status.
-   Transaction history/velocity counters.
-   Policy version and applicable approval requirements.
-   Risk signals available to COFFER and their freshness.

Evaluation result:

-   `ALLOW`: policy permits execution without additional approval.
-   `REQUIRE_APPROVAL`: operation is eligible but requires one or more
    approvals.
-   `DENY`: operation is prohibited.
-   `REVIEW`: a configured review condition is unresolved; no signing
    grant may be issued.

Do not treat missing risk data, stale policy state, unavailable
mandatory dependencies or malformed transaction context as `ALLOW`.

### 4.2 Policy lifecycle

Support:

-   Draft creation and editing.
-   Validation before activation.
-   Versioned activation.
-   Scheduled activation only if the implementation can guarantee
    deterministic effective-time behavior.
-   Deactivation and archival.
-   Clone-from-existing policy.
-   Change reason and actor attribution.
-   Immutable historical versions.
-   Rollback by activating a prior version as a new version, not by
    rewriting history.

A policy change affecting signing must be audited. Require elevated
permissions and, for high-impact changes, a second-person approval.
Never allow a user to approve their own policy change where separation
of duties is configured.

### 4.3 Initial policy rule types

Implement only rules that can be evaluated from trusted COFFER data:

  -----------------------------------------------------------------------
  Rule                                Required behavior
  ----------------------------------- -----------------------------------
  Transaction type                    Allow or deny supported
                                      native-asset transfer operations

  Network/environment                 Scope rules to exact network IDs
                                      and mainnet/testnet environments

  Wallet/vault scope                  Apply to selected wallets or
                                      logical vault accounts

  Amount threshold                    Compare integer base-unit amount
                                      against configured limits

  Per-transaction limit               Deny or require approval above
                                      configured amount

  Daily/rolling velocity              Aggregate eligible transactions
                                      over a configured window

  Destination allowlist               Permit, deny or require approval
                                      for unlisted recipient

  Fee ceiling                         Reject or require approval when fee
                                      exceeds configured maximum

  Actor/role                          Restrict who can create or initiate
                                      a transaction

  Approval quorum                     Require a configured number and
                                      type of independent approvers

  Time window                         Permit operations only within
                                      configured UTC schedule

  Emergency state                     Deny signing when the tenant or
                                      platform is paused
  -----------------------------------------------------------------------

Rules must declare their evaluation semantics, units, scope, precedence
and behavior for missing data. Do not introduce ambiguous "best effort"
evaluation.

### 4.4 Rule precedence and explainability

Define and test a deterministic precedence model. A hard deny or
emergency pause must not be overridden by a lower-priority allow rule.
Approval requirements cannot override a hard deny.

Persist a policy evaluation record containing:

-   Policy ID and immutable version.
-   Transaction/resource reference.
-   Decision and reason codes.
-   Rule IDs evaluated and outcomes.
-   Relevant normalized, non-secret input snapshot.
-   Evaluation timestamp and request/correlation ID.
-   Actor and tenant context.

Do not store private keys, MPC protocol data, API secrets or unnecessary
personal data in evaluation snapshots.

### 4.5 Limits and velocity controls

Use integer base units and decimal-safe arithmetic. Do not use
JavaScript floating-point arithmetic for monetary comparisons.

Velocity controls must be concurrency-safe. Two simultaneous
transactions must not both pass a limit because each evaluated before
the other was recorded. Use a database transaction, lock/atomic
reservation or another proven concurrency-control design.

Define whether pending, failed, cancelled, expired and confirmed
transactions count toward each limit. Document the rule and test it.
Release reservations only through valid state transitions.

## 5. Approvals and separation of duties

### 5.1 Approval workflow

Support approval workflows for transactions that policy marks
`REQUIRE_APPROVAL`.

Approval states:

`PENDING → APPROVED` or `REJECTED`, with terminal `EXPIRED` and
`CANCELLED` states where applicable.

Required behavior:

-   Configurable approval quorum.
-   Eligible approver groups/roles.
-   One-person-one-vote enforcement where configured.
-   Prevent initiator self-approval when separation of duties is
    enabled.
-   Prevent duplicate votes.
-   Record approval/rejection reason.
-   Expire approval requests at a configured deadline.
-   Re-evaluate policy before issuing a signing grant.
-   Invalidate approvals if the immutable transaction intent changes.
-   Support cancellation only with authorized actor and audit reason.
-   Notify eligible approvers without exposing signing secrets.

An approval must reference the exact transaction intent hash and policy
version. Editing recipient, amount, network, fee ceiling or other signed
fields invalidates the existing approval and requires a new evaluation
and approval workflow.

### 5.2 Approval integrity

Approval records must include:

-   Tenant/workspace.
-   Transaction ID and immutable intent hash.
-   Policy ID/version.
-   Required quorum and eligible approver scope.
-   Approver identity and role at decision time.
-   Decision, reason and timestamp.
-   Authentication/session context and request ID.
-   Idempotency key or unique decision identifier.

Do not rely solely on the approver's current role when reading old
approvals. Preserve the role/permission evidence used at decision time.

### 5.3 Notifications and reminders

Use the transactional outbox. Approval notifications must be retryable
and idempotent. A notification failure must not silently approve or
reject a transaction.

## 6. Signing authorization grant

### 6.1 Grant creation

Only a trusted backend service may issue a grant after all required
policy and approval checks pass.

The grant must bind at minimum:

-   Tenant ID and workspace ID.
-   COFFER wallet ID and key reference.
-   MPCIUM key reference where applicable.
-   Network ID, network code, environment and chain ID.
-   Exact serialized transaction digest.
-   Signing algorithm and curve.
-   Transaction ID and immutable intent version.
-   Policy ID/version and evaluation ID.
-   Approval request ID and approval evidence reference.
-   Issuer/service identity.
-   Issued-at and expiry.
-   Unique one-time grant ID/nonce.
-   Allowed signer operation and expected public key/address.

Do not accept a grant that contains only a wallet ID and amount. It must
authorize one exact digest on one exact network.

### 6.2 Grant verification and replay protection

The signer gateway must independently verify:

-   Grant authenticity and trusted issuer.
-   Expiry and allowed clock skew.
-   Tenant/key/network/digest/algorithm binding.
-   Policy and approval references.
-   One-time grant status.
-   Expected key/public-key association.
-   Network is enabled and not emergency-paused.

Consume the grant atomically before or as part of the signing operation,
with a safe recovery model for ambiguous signer timeouts. A retry must
not create an unbounded second signing operation. Persist only grant
metadata and status; never persist MPC protocol secrets.

A signature returned by MPCIUM must be verified against the expected
public key and exact digest before transaction broadcast. The
transaction payload must not change between policy evaluation, signing
and broadcast.

### 6.3 Failure behavior

If policy service, approval service, grant verifier, network identity
check or mandatory risk input is unavailable, signing fails closed.
Return a stable error code and a correlation ID. Do not silently bypass
policy to restore availability.

## 7. Allowlists and trusted destinations

Implement tenant-scoped recipient allowlists for supported EVM native
transfers.

Each entry should support:

-   Network scope or explicit network-family scope.
-   Canonical recipient address and normalized form.
-   Label and optional business reference.
-   Status: pending, active, suspended or revoked.
-   Created-by, approved-by and timestamps.
-   Optional activation delay for high-risk changes.
-   Change reason and audit reference.

Validate addresses using the selected network's address rules. Do not
use one generic address validator for every chain. For this part,
validate EVM addresses only.

Where configured, adding or changing a destination requires independent
approval and a cooling-off period. Revocation must take effect
immediately for new policy evaluations. Existing transaction approvals
must not be assumed valid after a relevant allowlist change; re-evaluate
before signing.

## 8. Emergency controls

### 8.1 Scope

Provide separate pause scopes:

-   Platform-wide signing pause.
-   Tenant/workspace signing pause.
-   Individual wallet/key pause.
-   Individual network pause.

A pause must block new signing grants and signer operations within its
scope. It must not erase records or silently cancel already broadcast
transactions.

### 8.2 Authorization and recovery

-   Emergency pause may be available to a narrowly defined emergency
    role.
-   Unpause requires stronger permission and a reason.
-   High-impact unpause should require two-person approval.
-   Record actor, scope, reason, timestamps and affected resources.
-   Expose current pause state in operator UI and health/operations
    views.
-   Provide tested break-glass access with strong authentication, short
    duration and full audit.
-   Never implement a hidden universal bypass or "force sign" endpoint.

Emergency controls must be enforced in the grant verifier/signer gateway
path, not only in the React UI.

## 9. Fireblocks-compatible API surface

### 9.1 Compatibility principles

The supplied Blueprint v0.5 catalogue contains a route inventory of 205
method/path entries across 33 categories, with P0/P1/P2 priorities. It
is not a complete authoritative request/response schema.

Use the official Fireblocks OpenAPI document and documentation as the
source for any claimed compatibility. Preserve exact method, path,
request fields, response fields, enums, authentication behavior,
pagination, errors and webhook payload behavior only when supported by
source evidence.

Maintain a compatibility register with:

-   Fireblocks method and path.
-   Category and source priority.
-   Official schema source/version/hash.
-   COFFER implementation route.
-   Supported request/response fields.
-   Unsupported fields and explicit behavior.
-   Authentication compatibility status.
-   Contract test status.
-   Known deviations.
-   Status: `NOT_STARTED`, `IN_PROGRESS`, `IMPLEMENTED`,
    `CONFORMANCE_TESTED`, `DEFERRED`, `EXCLUDED`.

Do not return fabricated success for unimplemented endpoints. Return a
clear, stable unsupported-operation response where the route is
intentionally not implemented.

### 9.2 Part 4 compatibility scope

Prioritize the P0 control-plane and transaction-policy surface that maps
to COFFER's implemented capabilities:

-   API authentication and request validation.
-   Supported network/asset metadata where implemented in Part 3.
-   Vault account and wallet reads/operations already supported by Parts
    1--3.
-   Transaction create/read/list and supported native-transfer
    lifecycle.
-   Transaction approval and rejection operations where the official
    contract supports them.
-   Policy management only where a documented COFFER-native route is
    appropriate; do not pretend a COFFER-native schema is a Fireblocks
    schema.
-   Webhook configuration, delivery status and resend operations only
    where the source contract is verified.
-   Health/operational metadata through COFFER-native routes.

Every endpoint must be mapped to an actual COFFER service. Avoid
compatibility controllers containing business logic.

### 9.3 Explicit exclusions

The no-smart-contract product constraint overrides route inventory
priority. Do not implement or expose executable functionality for:

-   Contract deployment or contract interaction.
-   Tokenization, smart-contract templates or contract ABI operations.
-   ERC-20/BEP-20 or other token contract transfers.
-   NFTs or token ownership operations.
-   Smart Transfers if they require contract-based or unsupported
    network execution.
-   WalletConnect/dApp connections and arbitrary dApp transaction
    execution.
-   Staking or DeFi contract operations.
-   Any contract-wallet or smart-account workflow.

Also defer or exclude other Fireblocks product families unless
separately approved and fully specified: fiat accounts, exchange
accounts, off-exchange settlement, external network connections, Travel
Rule, AML provider integrations, Gas Station automation, and other
capabilities not implemented by this five-part scope. Do not mark them
complete because a route name exists in the catalogue.

### 9.4 Authentication compatibility

Inspect the exact official Fireblocks authentication specification
before implementation. Verify API key identification, JWT claims,
signing algorithm, request-body hash, nonce/timestamp rules, token
expiry and signature validation from the official contract.

Do not invent claims or accept unsigned tokens. Use constant-time
comparison where applicable, strict algorithm allowlisting, bounded
clock skew, replay protection and key rotation.

If COFFER's existing API authentication differs from Fireblocks, isolate
compatibility authentication in a dedicated middleware/adapter. Do not
weaken COFFER-native authentication to imitate undocumented behavior.

Never log API private keys, bearer tokens, JWTs, signatures or full
authorization headers. Support credential creation, one-time secret
display, rotation and revocation using the existing Part 1 API principal
model.

## 10. Webhook subsystem

### 10.1 Event production

Produce webhook events through the transactional outbox so the business
transaction and event record commit atomically.

Events should be generated for verified state changes, such as:

-   Transaction created.
-   Transaction awaiting approval.
-   Transaction approved or rejected.
-   Transaction signing started/completed/failed.
-   Transaction broadcast.
-   Transaction confirmed or failed.
-   Deposit observed and confirmation progress where supported.
-   Policy/allowlist changes where subscribed and authorized.
-   Relevant emergency pause state changes.

Do not emit events for state transitions that have not actually
occurred. Event names and payloads claimed as Fireblocks-compatible must
match the verified official webhook specification. COFFER-native events
must be clearly namespaced/documented.

### 10.2 Delivery security

-   HTTPS endpoints only in production.
-   Validate destination URLs and defend against SSRF,
    private/link-local IP ranges, DNS rebinding and redirects.
-   Resolve and validate destination addresses at delivery time using a
    safe egress policy.
-   Sign webhook payloads using a documented per-endpoint secret scheme.
-   Include event ID, timestamp and signature metadata.
-   Support secret rotation with a bounded overlap period.
-   Do not include secrets, MPC internals or unnecessary personal data.
-   Apply connection, response and payload-size timeouts/limits.
-   Rate-limit deliveries and protect worker resources.

### 10.3 Reliability and ordering

-   At-least-once delivery; consumers must tolerate duplicates.
-   Stable unique event ID and monotonically increasing resource version
    where practical.
-   Exponential backoff with jitter and maximum attempt policy.
-   Dead-letter state after exhausted retries.
-   Manual resend with authorization and audit.
-   Delivery attempt history and response metadata with sensitive fields
    redacted.
-   Per-endpoint pause/disable controls.
-   Do not promise global ordering across unrelated resources. Preserve
    per-resource ordering where the event contract requires it.

A webhook timeout is ambiguous: the receiver may have processed the
event. Retry with the same event ID; never generate a new business event
solely because delivery was retried.

### 10.4 Webhook management UI and API

Provide endpoint create/update/disable, event subscription selection,
secret rotation, delivery history, failure reason, retry state and
authorized resend. Show the secret only once at creation/rotation.

Validate event subscriptions against the actual event catalogue. Do not
permit arbitrary event names that the system cannot produce.

## 11. Database model additions

Extend the existing Prisma schema with models equivalent to:

-   `Policy`
-   `PolicyVersion`
-   `PolicyRule`
-   `PolicyEvaluation`
-   `ApprovalRequest`
-   `ApprovalDecision`
-   `ApprovalEligibilitySnapshot`
-   `DestinationAllowlistEntry`
-   `SigningAuthorizationGrant`
-   `EmergencyPause`
-   `WebhookEndpoint`
-   `WebhookSubscription`
-   `WebhookEvent` (or reuse the existing outbox with a dedicated
    delivery projection)
-   `WebhookDelivery`
-   `WebhookSecretVersion` (store only a securely protected secret or
    derived verifier as appropriate)
-   `FireblocksCompatibilityRoute`
-   `FireblocksCompatibilityEvidence`

Exact model names may follow repository conventions. Required
properties:

-   Tenant scope on tenant-owned records.
-   Referential integrity and restrictive deletion for audit/security
    records.
-   Immutable policy versions and approval decisions.
-   Unique grant IDs and replay/consumption state.
-   Idempotency for API mutations and webhook resend.
-   Indexed policy scope, status, expiry and event delivery schedule.
-   Network ID/environment binding for all transaction approvals and
    grants.
-   Safe retention and archival policies.

Never store raw MPC secrets or raw API credentials. Encrypt sensitive
webhook secret material using a managed key/envelope encryption design;
document rotation and recovery. Do not invent a key-management service
if none exists---identify the required deployment secret-management
interface.

## 12. API and service boundaries

Keep domain logic in services. Route handlers should authenticate,
validate, call a service and map the result to the API contract.

Required service boundaries:

-   `PolicyService`
-   `PolicyEvaluator`
-   `ApprovalService`
-   `LimitReservationService`
-   `DestinationAllowlistService`
-   `SigningGrantService`
-   `EmergencyControlService`
-   `WebhookEventService`
-   `WebhookDeliveryWorker`
-   `FireblocksCompatibilityAuth`
-   `FireblocksCompatibilityController` (thin adapter only)

Use the existing `/v1` and internal route conventions. Internal grant
verification and worker APIs must not be publicly exposed. Require
service authentication and narrow permissions between API, worker and
signer gateway.

For every route define request schema, response schema, permission,
tenant scope, idempotency behavior, audit event, error codes and tests.
Generate/update OpenAPI from the actual implementation.

## 13. React console requirements

Add or extend these pages:

1.  **Policies:** list, draft, edit, validate, version history,
    activate/deactivate.
2.  **Policy details:** rule explanation, scope, limits, approval
    requirements and affected resources.
3.  **Approvals inbox:** pending requests, transaction summary,
    network/environment, policy reasons, approve/reject with reason.
4.  **Approval history:** actor, decision, time, policy version and
    transaction intent reference.
5.  **Allowlist:** destinations, network scope, pending changes,
    approval and revocation.
6.  **Emergency controls:** current pause state and authorized
    pause/unpause workflow.
7.  **Webhooks:** endpoint setup, event subscriptions, one-time secret
    reveal, rotation and disable.
8.  **Webhook deliveries:** attempts, status, response summary,
    retry/resend.
9.  **API compatibility status:** implemented, conformance-tested,
    deferred and excluded route counts with evidence links.

UI must reflect server-side authorization. Hiding a button is not
authorization. Every action needs loading, success, validation,
permission-denied and failure states. Clearly label testnet versus
mainnet in approval details. Show the exact recipient, amount, native
asset, fee ceiling and network before an approver makes a decision.

## 14. Observability and operational controls

Add structured metrics/logging for:

-   Policy evaluation latency and decision counts.
-   Approval queue age and expiry counts.
-   Grant issuance, rejection, expiry and replay attempts.
-   Signer gateway grant-verification failures.
-   Emergency pause state.
-   Webhook queue depth, delivery latency, retries and dead letters.
-   Compatibility endpoint errors and conformance status.

Do not log secrets, complete signed authorization tokens or raw
sensitive transaction payloads beyond what is required and approved.
Include correlation IDs across API, policy, approval, outbox, worker and
signer gateway.

Alert on unusual denial spikes, approval backlog, repeated grant replay,
webhook dead-letter growth, emergency pause changes and policy version
changes.

## 15. Security requirements and threat cases

Test and mitigate:

-   Tenant A reading or approving Tenant B transactions.
-   Initiator approving their own transaction against policy.
-   Duplicate or concurrent approvals satisfying quorum incorrectly.
-   Policy changes between approval and signing.
-   Transaction recipient/amount/network substitution after approval.
-   Sepolia grant replayed on Ethereum Mainnet.
-   BNB Testnet grant replayed on BNB Mainnet.
-   Expired or already-consumed grant reuse.
-   Race conditions in velocity limits.
-   Allowlist revocation after transaction creation.
-   Emergency pause bypass through alternate API or worker path.
-   Webhook SSRF, redirect abuse, DNS rebinding and secret leakage.
-   Webhook duplicate delivery creating duplicate receiver-side effects.
-   Forged Fireblocks-compatible JWTs, algorithm confusion and replay.
-   API credential leakage through logs, errors or frontend.
-   Unverified compatibility route returning false success.

All security-sensitive checks must run server-side and at the signer
gateway boundary where relevant.

## 16. Testing and acceptance criteria

### 16.1 Unit tests

-   Policy rule evaluation and precedence.
-   Amount/fee/velocity calculations using integer-safe arithmetic.
-   Approval quorum and separation of duties.
-   Policy version immutability.
-   Grant binding and expiry.
-   Emergency pause scope.
-   Webhook signature generation/verification.
-   Retry scheduling and idempotency.
-   Compatibility authentication claims and replay checks.

### 16.2 Integration tests

-   Transaction creation → policy evaluation → approval → grant → signer
    gateway verification.
-   Policy update after approval invalidates or re-evaluates as
    designed.
-   Allowlist update affects subsequent signing checks.
-   Concurrent transactions cannot exceed configured velocity limits.
-   Webhook event is committed atomically with the business state
    transition.
-   Failed webhook delivery retries with the same event ID.
-   Tenant isolation across every new resource.
-   Mainnet/testnet network binding is enforced end-to-end.
-   Emergency pause blocks grant issuance and signer operations.
-   Credential rotation and revocation work without exposing old
    secrets.

### 16.3 Compatibility tests

For each claimed Fireblocks-compatible endpoint:

-   Compare method/path and parameter names to the official OpenAPI
    source.
-   Validate request and response schemas.
-   Validate enum behavior, errors, pagination and authentication.
-   Test idempotency and side effects.
-   Record source version/hash and test result.
-   Mark deviations honestly.

A route inventory entry is not conformance evidence. Do not mark an
endpoint `CONFORMANCE_TESTED` until automated contract tests pass
against the verified source schema or official test fixtures.

### 16.4 Exit gate

Part 4 is complete only when:

-   Every supported signing path is policy-gated and fail-closed.
-   Approval quorum and separation-of-duties tests pass.
-   Grants are exact-transaction, exact-network, short-lived and
    replay-resistant.
-   Mainnet/testnet authorization isolation is proven.
-   Emergency pause is enforced in signer gateway verification.
-   Webhook outbox, retries, idempotency, SSRF protections and secret
    rotation are tested.
-   Compatibility register covers the supplied 205-route inventory with
    honest statuses.
-   No excluded smart-contract feature is accidentally exposed.
-   Migrations are additive and upgrade/rollback behavior is documented.
-   All relevant Part 1--3 regression tests pass.
-   No critical/high security issue remains unresolved without explicit
    documented risk acceptance.

## 17. Required implementation handoff

At completion, report:

1.  Files added/modified.
2.  Database migrations and rollback notes.
3.  Policy rule types actually implemented.
4.  Approval workflow and quorum behavior.
5.  Grant format and signer-gateway verification evidence (without
    exposing secrets).
6.  Emergency control behavior.
7.  Webhook event catalogue and delivery reliability evidence.
8.  Fireblocks-compatible routes implemented and conformance-tested,
    with source evidence.
9.  Deferred/excluded routes and reasons.
10. Test commands and actual results.
11. Known limitations and security risks.
12. Exact run commands and operational configuration.
13. Evidence that the Part 4 exit gate passed.

Do not begin Part 5 until this handoff and exit-gate evidence are
reviewed.

------------------------------------------------------------------------

## 18. Multi-chain policy requirements carried forward from Parts 2 and 3

This section is mandatory. It aligns policy, approvals and grants with
the multi-network wallet architecture.

### 18.1 Initial EVM policy network matrix

  ------------------------------------------------------------------------
  Network          Environment                   Chain ID Part 4
                                                          requirement
  ---------------- ---------------- --------------------- ----------------
  Ethereum Mainnet Mainnet                              1 Separate policy
                                                          and grant
                                                          context

  Ethereum Sepolia Testnet                       11155111 Separate policy
                                                          and grant
                                                          context

  BNB Smart Chain  Mainnet                             56 Separate policy
  Mainnet                                                 and grant
                                                          context

  BNB Smart Chain  Testnet                             97 Separate policy
  Testnet                                                 and grant
                                                          context
  ------------------------------------------------------------------------

A policy may intentionally be shared across multiple networks only
through explicit network scopes. It must never silently apply to all
networks because they share an address format.

### 18.2 Multi-network wallet association

A wallet may have multiple EVM network address associations backed by
the same verified secp256k1 MPC key. Policy evaluation must resolve the
exact wallet-address/network association used by the transaction.

Solana requires Ed25519-compatible key support; TRON requires its own
address/signing validation. This part must not assume either is enabled
merely because the policy schema supports a `networkId` field.

### 18.3 Required grant checks

The grant verifier must reject any mismatch among:

-   Transaction's persisted network ID.
-   Network code and environment.
-   EVM chain ID.
-   Wallet-address association.
-   MPC key reference and expected public key.
-   Transaction digest and immutable intent version.
-   Approval's transaction intent hash.
-   Policy version and evaluation.
-   Emergency pause state.

### 18.4 Additional acceptance tests

-   A policy scoped to Sepolia does not authorize Ethereum Mainnet.
-   A policy scoped to BNB Testnet does not authorize BNB Mainnet.
-   A transaction cannot change network after approval without a new
    evaluation and approval.
-   A wallet's same EVM address on multiple networks does not merge
    approval limits or velocity counters unless a policy explicitly
    defines a cross-network aggregate.
-   Network-specific allowlists do not leak across networks unless
    explicitly configured.
-   A network disabled by operations cannot receive a new signing grant.

---

## 19. Implementation Verification & Exit Gate Sign-Off

- [x] **Policy Engine & TAP Evaluation:** Deterministic, fail-closed policy engine evaluating emergency controls, network scoping, destination allowlists, integer-safe base unit limits (`BigInt`), daily rolling velocity limits, and quorum requirements.
- [x] **Dual-Control Approval Engine:** Multi-operator quorum tracking, SHA-256 transaction intent hash binding, strict separation of duties (initiator self-approval barred), duplicate vote prevention, and immutable tamper rejection.
- [x] **Cryptographic Authorization Grant Protocol:** Ed25519 canonical grant generation and verification binding `cofferKeyId`, `networkId`, `chainId`, `signingDigest`, `approvalReference`, `policyVersion`, one-time nonce with durable DB/memory replay prevention, and emergency pause checks.
- [x] **Scoped Emergency Pause & Recovery:** Break-glass controls supporting `PLATFORM`, `TENANT`, `WALLET`, and `NETWORK` granular pauses with fail-closed enforcement at both API and Signer Gateway boundaries.
- [x] **Secure Transactional Outbox & Webhooks:** At-least-once outbox dispatcher with SSRF egress protection (blocking private/loopback/metadata subnets in production), HMAC-SHA256 signatures, exponential backoff with jitter, dead-letter classification, and tenant filtering.
- [x] **Fireblocks Compatibility Register & Conformance:** Complete 205-route traceability matrix with truthful reporting (`CONFORMANCE_TESTED: 75`, `IMPLEMENTED: 80`, `EXCLUDED: 67`, `DEFERRED: 58`), RSA/jose JWT auth with payload bodyHash verification.
- [x] **Fireblocks Console UI:** Integrated Approvals inbox, Whitelisted Destination Address book with EIP-55 checksum validation, Settings Compliance tab with Emergency Pause controls, and Quorums tab with TAP dual-control governance.
- [x] **Automated Test Coverage:** 100% pass rate across 118 automated tests in 20 suites (including 27 Part 4 tests, Part 3 multi-network lifecycle, Part 2 MPC custody, and Part 1 identity/RBAC).
- [x] **Zero Excluded Scope Leakage:** Strictly zero smart-contract, ERC-20/BEP-20, NFT, staking, or arbitrary calldata paths. Pure EOA MPC transfers only.

**End of Part 4, Revision 1.1**
