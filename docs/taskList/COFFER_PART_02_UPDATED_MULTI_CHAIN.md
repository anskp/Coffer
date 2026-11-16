# COFFER --- Part 2 of 5

## MPCIUM integration, signer gateway, key lifecycle and EOA wallet custody

**Document ID:** COFFER-PART-02\
**Baseline:** COFFER Digital Asset Custody Blueprint v0.5 and completed
Part 1\
**Purpose:** Implementation specification for the MPC and wallet custody
layer\
**Status:** Build specification --- not an implementation, audit, or
production certification

------------------------------------------------------------------------

# 0. Instructions to the AI coding agent

You are continuing the existing COFFER repository after Part 1 has
passed its exit gate. This part implements the real MPC-backed key and
wallet custody foundation. It must integrate with the existing identity,
tenant, RBAC, audit, idempotency, outbox and API conventions from Part
1.

**Do not rebuild Part 1. Do not replace the architecture. Do not remove
MPCIUM.**

## 0.1 Mandatory execution sequence

1.  Inspect the current repository and Part 1 completion report.
2.  Verify that Part 1 migrations and tests still pass before making
    changes.
3.  Inspect the exact checked-out MPCIUM repository, commit, release,
    configuration templates, installation guide, CLI help, Go client and
    TypeScript client.
4.  Produce an MPCIUM capability matrix based on source code and
    executable tests.
5.  Propose the integration boundary and data model before implementing.
6.  Implement the COFFER `SignerProvider` contract and MPCIUM adapter.
7.  Implement the signer gateway and transaction-bound authorization
    boundary.
8.  Implement MPC cluster/participant operations and key reference
    lifecycle.
9.  Implement logical vault accounts, EOA MPC wallets and address
    records.
10. Run real local MPCIUM key-generation and signing tests only through
    documented, verified MPCIUM interfaces.
11. Run all Part 1 regression tests and this part's tests.
12. Produce the Part 2 completion report and wait for Part 3.

Do not skip source inspection and jump directly to writing integration
code.

## 0.2 Current development environment context

The developer's current local environment has already reached the
following state:

-   Kali Linux running under WSL2.
-   Go installed and verified as `go version go1.27.4 linux/amd64`.
-   Go workspace reported as `/home/anas/go`.
-   MPCIUM repository cloned at `~/projects/mpcium`.
-   Repository working tree was clean on branch `master` at the time of
    the last check.
-   MPCIUM binaries are available locally as `mpcium` and `mpcium-cli`.
-   `docker compose up -d` in the MPCIUM repository started:
    -   NATS container, exposing port `4222` and monitoring endpoint
        `8222`.
    -   Consul container, exposing port `8500`.
-   NATS monitoring returned server version `2.15.2`.
-   Consul leader endpoint returned a leader address.
-   CLI help was inspected for `generate-peers`, `register-peers`,
    `generate-identity`, `generate-initiator` and `mpcium start`.

**Treat these as the last reported local observations, not guaranteed
current runtime state.** Verify containers, binaries, versions and
repository status before relying on them.

The developer has not yet demonstrated a completed MPCIUM node cluster,
successful DKG, or successful signature. Do not claim those operations
already work.

## 0.3 Architecture decisions that must not change

-   COFFER is an independent product. It is not COPYm and is not the
    full Fystack platform.
-   MPCIUM is the intended external MPC node/engine candidate. Keep it
    as an external runtime dependency behind a COFFER adapter.
-   Reuse the reviewed upstream cryptographic implementation. Do not
    implement custom threshold ECDSA/EdDSA mathematics.
-   COFFER owns tenant authorization, policy decisions, approval
    workflow, immutable transaction intent, signer gateway,
    key-reference mapping, wallet records, chain integration and audit.
-   MPCIUM is not COFFER's policy engine and must not decide whether a
    tenant is allowed to spend funds.
-   Wallet model is **EOA MPC only**.
-   Vault accounts and child vaults are off-chain logical groupings
    only.
-   No smart contracts, contract wallets, contract deployments, contract
    calls or token mint/burn.
-   JavaScript + Express for COFFER backend; React frontend; MySQL +
    Prisma for COFFER's primary database. Do not rewrite COFFER in
    TypeScript.
-   A Go bridge is permitted only if the official Go client is the
    verified, maintainable integration path and the TypeScript client is
    unsuitable. Keep that bridge small and internal.
-   Never store MPC private key shares, protocol nonces, pre-signatures
    or participant secrets in COFFER's MySQL database, API responses,
    frontend state or logs.

------------------------------------------------------------------------

# 1. Part 2 objective and end-to-end outcome

## 1.1 Objective

Build the custody layer that allows COFFER to:

1.  Register and monitor an MPCIUM cluster and its participants.
2.  Authenticate COFFER's internal signer service to the MPC adapter.
3.  Create a distributed key through MPCIUM.
4.  Store only public key material and non-secret references in COFFER.
5.  Bind a COFFER wallet/key record to the MPCIUM key reference.
6.  Create a logical vault account without creating any blockchain key
    or address implicitly.
7.  Explicitly create an EOA MPC wallet from an existing/new approved
    key operation.
8.  Derive and validate a chain address only through a verified
    derivation path.
9.  Request a test signature only through the signer gateway and a valid
    authorization grant.
10. Independently verify the resulting signature against the expected
    public key and exact message/digest.

Part 2 must prove a real MPCIUM-backed test flow. A mock adapter alone
is not sufficient for the exit gate.

## 1.2 End-to-end acceptance flow

The target flow for this part is:

``` text
Authorized COFFER administrator
        |
        v
COFFER API + tenant/RBAC validation
        |
        v
Vault account creation (logical record only)
        |
        v
Explicit EOA wallet creation request
        |
        v
COFFER key operation record
        |
        v
Signer gateway / SignerProvider
        |
        v
MPCIUM client adapter
        |
        v
MPCIUM participant cluster
        |
        v
Distributed key generation
        |
        v
Public key + MPCIUM key reference returned
        |
        v
COFFER key registry stores non-secret metadata
        |
        v
Verified address derivation
        |
        v
Wallet/address records persisted
```

A separate signing validation flow:

``` text
Test signing request
        |
        v
Exact message/digest + key reference
        |
        v
COFFER authorization grant validation
        |
        v
Signer gateway
        |
        v
MPCIUM threshold signing
        |
        v
Signature returned
        |
        v
Independent signature verification
        |
        v
Audit event + operation result
```

This is a test-signing flow, not a blockchain transaction workflow.
Transaction construction, policy engine, approvals and broadcast are
implemented in later parts. Until those exist, only a restricted
development/test signing operation may be enabled. Never expose a
production endpoint that signs arbitrary caller-supplied digests.

------------------------------------------------------------------------

# 2. MPCIUM source and capability verification

## 2.1 Pin the exact MPCIUM version

Before integration:

-   Record the Git remote URL.
-   Record current branch and exact commit SHA.
-   Record the release/version reported by the binary.
-   Record the Go version required by `go.mod`.
-   Record the license and bundled notices.
-   Record direct and transitive dependency versions.
-   Inspect the repository's `README.md`, `INSTALLATION.md`, `SETUP.md`,
    `SECURITY.md`, configuration templates, `Makefile`, examples and E2E
    tests.
-   Inspect the actual source for client APIs, event schemas,
    cryptographic operations, persistence and authorization.
-   Do not rely solely on a README capability statement.

Create `docs/mpc/mpcium-capability-matrix.md` with these columns:

  --------------------------------------------------------------------------
  Capability       Upstream        Source        Executable    COFFER status
                   documentation   location /    proof         
                   claim           symbol                      
  ---------------- --------------- ------------- ------------- -------------
  ECDSA secp256k1  Verify          Required      Required      Unknown until
  DKG                                                          tested

  ECDSA signing    Verify          Required      Required      Unknown until
                                                               tested

  EdDSA Ed25519    Verify          Required      Required      Unknown until
  DKG                                                          tested

  EdDSA signing    Verify          Required      Required      Unknown until
                                                               tested

  Public-key       Verify          Required      Required      Unknown until
  result format                                                tested

  HD derivation /  Verify          Required      Required      Unknown until
  chain code                                                   tested

  Keygen result    Verify          Required      Required      Unknown until
  routing                                                      tested

  Sign result      Verify          Required      Required      Unknown until
  routing                                                      tested

  Client           Verify          Required      Required      Unknown until
  authentication                                               tested

  Authorizer       Verify          Required      Required      Unknown until
  feature                                                      tested

  Node identity /  Verify          Required      Required      Unknown until
  peer                                                         tested
  registration                                                 

  Node restart and Verify          Required      Required      Unknown until
  state                                                        tested
  persistence                                                  

  Backup / restore Verify          Required      Required      Unknown until
                                                               tested

  Resharing /      Verify          Required      Required      Unknown until
  dynamic group                                                tested

  Operation status Verify          Required      Required      Unknown until
  / timeout                                                    tested
  behavior                                                     
  --------------------------------------------------------------------------

Do not mark any capability as supported solely because the repository
has a similarly named package or command.

## 2.2 Inspect the local CLI rather than guessing commands

The current CLI help has shown these command families:

-   `generate-peers`
-   `register-peers`
-   `generate-identity`
-   `generate-initiator`
-   `generate-authorizer`
-   `recover`
-   `start`
-   `version`

The exact flags must be obtained from the checked-out binary using
`--help` for each command. Do not invent flags, file names, config keys
or setup sequence.

The developer previously saw:

-   `mpcium start --help` with node name, config, decryption/password
    and peer-file options.
-   `mpcium-cli generate-peers --help` with node count and output path.
-   `mpcium-cli register-peers --help` with peers file and environment.
-   `mpcium-cli generate-identity --help` with node name, peers file,
    output directory and optional Age encryption.
-   `mpcium-cli generate-initiator --help` with node name, output
    directory, optional Age encryption and algorithm.

Re-run help and verify exact behavior against source before producing
commands.

## 2.3 MPCIUM capability boundaries

MPCIUM's upstream project describes:

-   Go-based distributed MPC nodes.
-   `tss-lib` integration.
-   ECDSA secp256k1 and EdDSA Ed25519.
-   Threshold key generation and signing.
-   Dynamic-group resharing capability in its project description.
-   Node-local Badger KV state/share storage.
-   NATS messaging.
-   Consul discovery/health checks.
-   Ed25519-based message authentication.
-   TypeScript and Go client options.

These are upstream project claims that COFFER must verify against the
exact pinned code/configuration. They do not prove that every chain,
derivation scheme, signature encoding, recovery process or production
security property is supported.

### Important distinction

MPCIUM provides an MPC engine/node framework. It does not provide the
entire custody platform.

COFFER must still implement:

-   Tenant and user access control.
-   Wallet/vault domain model.
-   Key-reference registry.
-   Transaction construction and serialization.
-   Network and asset registry.
-   Address validation.
-   Policy evaluation and approval workflows.
-   Transaction-bound signing authorization.
-   Signer gateway.
-   Blockchain RPC integration.
-   Indexing, confirmations and reorg reconciliation.
-   Webhooks, audit, operator UI and recovery governance.

------------------------------------------------------------------------

# 3. MPCIUM local cluster integration

## 3.1 Local development topology

For local development, use the developer's existing MPCIUM repository
and supporting NATS/Consul services if their health checks pass.

``` text
COFFER API (JavaScript / Express)
          |
          | authenticated internal request
          v
COFFER Signer Gateway
          |
          v
COFFER MPCIUM Adapter
          |
          | official client interface
          v
NATS messaging layer
          |
     +----+----+
     |    |    |
     v    v    v
  Node 0 Node 1 Node 2
     |    |    |
     +----+----+
          |
          v
  Distributed MPC protocol

Consul: node registration / discovery / health (as configured)
Badger: node-local MPC state/share storage (as configured)
```

Local nodes on one laptop are for development only. They share the same
physical host, operating system, storage and administrator boundary.
They do not provide production-grade independent failure domains.

## 3.2 Node configuration and identity

Implement a reproducible local setup guide based on the exact
checked-out MPCIUM documentation.

The guide must cover:

-   Peer list generation.
-   Node identity generation.
-   Initiator identity generation.
-   Authorizer identity generation if the selected authorization mode
    requires it.
-   Configuration file creation from the repository's actual template.
-   NATS URL and Consul address configuration.
-   Badger storage path and encryption password handling.
-   MPC threshold and node count.
-   Required chain-code configuration if HD wallet functionality is
    enabled.
-   Node start and graceful stop.
-   Node health and peer registration verification.
-   Restart persistence check.

Never put real passwords or private identity files into source control.
Use local ignored files and documented secret handling.

## 3.3 Threshold configuration

Model:

-   Total participant count `n`.
-   Signing threshold `t`.
-   MPCIUM cluster ID/version.
-   Participant IDs.
-   Participant public identity metadata.
-   Algorithm/curve profile.
-   Status and health.
-   Effective configuration fingerprint.

The upstream README describes a majority threshold rule
`t ≥ floor(n/2) + 1` and gives 2-of-3 as an example. Verify the exact
validation enforced by the checked-out code. Do not allow COFFER to
assume a quorum that MPCIUM will not accept.

Do not hard-code 2-of-3 for every environment. Make it an explicit
cluster configuration and record the security rationale.

## 3.4 NATS and Consul boundaries

-   Keep MPCIUM's NATS usage and subjects behind the MPCIUM adapter.
-   Do not let arbitrary frontend or public API clients connect to NATS.
-   Do not reuse MPCIUM internal NATS subjects for COFFER's general
    business events without explicit design and verified support.
-   Keep COFFER's own outbox/event messaging conceptually separate.
-   Restrict NATS and Consul network access to the required services.
-   Protect Consul's management interface.
-   Use service credentials and network restrictions where supported.
-   Confirm whether MPCIUM uses NATS credentials, TLS and Consul ACLs in
    the exact deployment configuration. Do not assume secure defaults.

## 3.5 Node-local storage

MPCIUM's documented architecture uses Badger KV for local state/share
storage. Verify exact encryption behavior and key/password requirements
in source.

Requirements:

-   Each node has its own storage directory and identity.
-   Filesystem permissions restrict access to the node service account.
-   Storage passwords are not stored in COFFER MySQL.
-   Node state is not copied into application logs or API payloads.
-   Backups are encrypted and access-controlled.
-   A restore test must prove that the node can restart and participate
    as expected.
-   Never copy share files from one participant into another
    participant's storage to simulate recovery.

------------------------------------------------------------------------

# 4. COFFER SignerProvider abstraction

## 4.1 Purpose

COFFER domain services must not call MPCIUM packages, NATS subjects or
node internals directly.

Create a JavaScript `SignerProvider` interface/contract. Use JSDoc and
runtime validation; do not use TypeScript.

The initial contract should define these operations:

### `createKey(input)`

Purpose: request a new distributed key through the configured MPC
provider.

Input should identify:

-   COFFER operation ID.
-   Tenant/workspace ID.
-   Requested algorithm/curve profile.
-   MPC cluster ID.
-   Optional supported derivation profile.
-   Idempotency/correlation reference.

Output should contain only:

-   Provider operation ID.
-   Provider key reference.
-   Public key material and encoding.
-   Algorithm/curve.
-   MPC cluster/version metadata.
-   Operation status.
-   Safe diagnostic metadata.

It must never return private shares, participant secrets or protocol
nonces.

### `derivePublicKey(input)`

Purpose: obtain a child/public key only if the upstream MPCIUM
implementation supports the required derivation behavior.

Input:

-   Provider key reference.
-   Verified derivation path/profile.
-   Algorithm/curve.
-   Operation ID.

Output:

-   Public key.
-   Path/profile used.
-   Public-key encoding.
-   Provider operation metadata.

**Important:** do not assume that MPC keygen automatically supports HD
derivation. Prove chain-code consistency, derivation path semantics,
participant behavior and reproducibility. If unsupported or unverified,
do not silently derive children using ordinary single-party private-key
code. Use an explicitly approved per-key strategy or leave derivation
unavailable.

### `signDigest(input)`

Purpose: request threshold signing for a digest/message after
authorization.

Input:

-   Provider key reference.
-   Algorithm/curve.
-   Exact digest/message bytes and encoding.
-   COFFER signing request ID.
-   Authorization grant reference.
-   MPC session/correlation reference.

Output:

-   Signature bytes and encoding.
-   Provider operation/session ID.
-   Public key/key reference used.
-   Completion status.
-   Safe protocol metadata.

No private key material may be returned.

### `getOperationStatus(input)`

Purpose: retrieve status for a keygen/signing operation when the
upstream client supports status retrieval or event correlation.

Normalize states such as:

-   `CREATED`
-   `QUEUED`
-   `RUNNING`
-   `SUCCEEDED`
-   `FAILED`
-   `TIMED_OUT`
-   `CANCELLED` only if supported by the provider.

Do not invent cancellation semantics.

### `healthCheck(input)`

Purpose: verify adapter connectivity and provider readiness.

Return structured health including provider version, cluster identity,
participant reachability/quorum if available, NATS/Consul dependency
status where supported, and timestamp.

Do not return secrets or internal credentials.

### `reshareKey(input)` --- conditional

Do not implement as an available production operation until exact
MPCIUM/tss-lib version, source path, semantics, failure behavior,
compatibility and recovery have been verified and tested.

If unsupported, return a clear `OPERATION_NOT_SUPPORTED` result and keep
the operation disabled.

## 4.2 Normalized errors

Create provider-neutral error types:

-   `SIGNER_UNAVAILABLE`
-   `SIGNER_AUTHENTICATION_FAILED`
-   `MPC_QUORUM_UNAVAILABLE`
-   `MPC_OPERATION_REJECTED`
-   `MPC_OPERATION_TIMEOUT`
-   `MPC_KEY_NOT_FOUND`
-   `MPC_UNSUPPORTED_ALGORITHM`
-   `MPC_UNSUPPORTED_DERIVATION`
-   `MPC_INVALID_SIGNATURE_RESULT`
-   `MPC_PROVIDER_ERROR`
-   `OPERATION_NOT_SUPPORTED`

Map upstream errors into these types without losing safe diagnostic
context. Do not expose raw internal NATS messages, credentials or
participant details to public API clients.

## 4.3 Adapter implementations

Create:

-   `MockSignerProvider` for automated tests only.
-   `MpciumSignerProvider` for the real MPCIUM integration.
-   A provider factory/configuration mechanism.

The mock provider must be impossible to enable accidentally in
production. Production startup must fail if the mock provider is
selected.

------------------------------------------------------------------------

# 5. MPCIUM client integration strategy

## 5.1 Preferred integration path

Inspect both:

-   MPCIUM's Go client under the upstream repository.
-   The published MPCIUM TypeScript client repository.

The COFFER backend is JavaScript. Prefer the official
TypeScript/JavaScript client if:

-   It is actively maintained and compatible with the pinned MPCIUM
    release.
-   Its package API and event models are documented.
-   It supports required authentication and result correlation.
-   It can be used from plain JavaScript without requiring a TypeScript
    application rewrite.
-   It passes integration and concurrency tests.

Do not assume that a TypeScript client requires COFFER itself to be
written in TypeScript. JavaScript can consume a compatible compiled
JavaScript package.

## 5.2 Go bridge fallback

Use a small Go bridge only if source inspection proves the Go client is
the reliable supported path and the JavaScript client is unavailable or
inadequate.

The bridge must:

-   Be an internal service, not a public API.
-   Expose a small versioned HTTP or gRPC contract.
-   Authenticate COFFER service-to-service requests.
-   Validate request schemas and operation IDs.
-   Use the official MPCIUM Go client rather than reimplementing MPC
    protocols.
-   Return normalized operation results.
-   Redact sensitive fields.
-   Implement deadlines, timeouts, concurrency limits and graceful
    shutdown.
-   Include integration tests.
-   Be separately buildable and deployable.

Do not duplicate MPCIUM business logic in the Go bridge.

## 5.3 Client result correlation

The upstream README describes a unique `ClientID` for each MPC client
instance to avoid result-routing conflicts when multiple clients consume
results concurrently.

Verify exact behavior in the client code.

Requirements:

-   Configure a stable unique client ID per COFFER adapter instance.
-   Do not share a result consumer identity between independent client
    instances unless upstream documentation explicitly permits it.
-   Test concurrent keygen/sign requests.
-   Test two COFFER adapter instances listening to the same cluster.
-   Prove that one operation cannot receive another operation's result.
-   Use COFFER operation IDs and provider session IDs for traceability.

## 5.4 Authentication and initiator identity

MPCIUM's client documentation describes a signer identity for
authenticated event initiation, including local signer and AWS KMS
signer options. COFFER must choose and document the appropriate
development and production signer model.

Requirements:

-   Use test-only identity material in local development.
-   Keep initiator private identity outside COFFER MySQL and outside the
    React app.
-   Protect identity files with filesystem permissions and encryption
    where supported.
-   Define key rotation and revocation procedure.
-   Use KMS/HSM integration only if explicitly configured and tested.
-   Do not place plaintext initiator keys in environment variables or
    logs.
-   Keep COFFER API authentication separate from MPCIUM event
    authentication. They are different trust boundaries.

------------------------------------------------------------------------

# 6. Signer gateway security boundary

## 6.1 Purpose

Implement `coffer-signer-gateway` as a separately controlled internal
service/process.

Its job is to:

1.  Authenticate the calling COFFER service.
2.  Verify the signing authorization grant.
3.  Verify tenant, key reference and operation binding.
4.  Check expiry, nonce and replay state.
5.  Enforce allowed algorithm, cluster and operation type.
6.  Resolve COFFER key ID to the MPCIUM provider key reference.
7.  Call only the configured `SignerProvider`.
8.  Validate the returned result.
9.  Record safe operation evidence and audit events.
10. Return only required signature/public metadata to the authorized
    internal caller.

The public Express API must not have direct network access to MPCIUM
nodes or unrestricted signing credentials.

## 6.2 Service-to-service authentication

Implement internal authentication for API-to-gateway requests.

Requirements:

-   Strong service identity.
-   Short-lived credentials or mutually authenticated transport where
    supported.
-   Explicit service permissions.
-   Network restrictions.
-   Credential rotation.
-   Request ID and correlation ID.
-   Replay protection.
-   No public internet exposure for signer endpoints.

Do not treat an unguessable internal URL as authentication.

## 6.3 Signer gateway API

Create an internal-only API contract. Suggested operations:

-   `POST /internal/v1/keys`
-   `GET /internal/v1/operations/{operationId}`
-   `POST /internal/v1/signing-requests`
-   `GET /internal/v1/health`

Adapt route names to the repository conventions.

The key creation route must be idempotent. The signing route must
require a verified authorization grant and must reject arbitrary
requests without it.

Never expose MPCIUM's raw NATS subjects, node commands or storage paths
as public COFFER APIs.

------------------------------------------------------------------------

# 7. Transaction-bound authorization grants

## 7.1 Why grants are required

The signer must not accept a generic "user is logged in" signal or a
reusable bearer token as permission to sign any digest.

A grant must authorize one exact operation. A material change to the
key, network, digest/message, algorithm, transaction intent, policy
version or approval reference must invalidate the grant.

## 7.2 Required grant bindings

The signed grant payload must bind at least:

-   Grant ID.
-   Issuer/service identity.
-   Audience: exact signer gateway/participant service.
-   Tenant/workspace ID.
-   COFFER wallet ID.
-   COFFER key ID and MPCIUM key reference.
-   Network ID where applicable.
-   Exact digest/message bytes or a cryptographic hash plus explicit
    encoding.
-   Transaction intent ID when a transaction intent exists.
-   Policy version when a policy decision exists.
-   Approval reference when approvals are required.
-   Signing request ID.
-   MPC session/challenge ID where available.
-   Algorithm and curve.
-   Permitted threshold/quorum or cluster policy reference.
-   Issued-at timestamp.
-   Expiry timestamp.
-   Unique nonce.
-   Operation type and scope.

For Part 2's isolated test-signing flow, transaction
intent/policy/approval fields may explicitly identify a test-only
operation. They must not be silently omitted from a production
transaction signing path.

## 7.3 Grant verification

Before MPC participation, verify:

-   Grant signature/authenticity.
-   Trusted issuer and expected audience.
-   Expiry and not-before time.
-   Unique nonce and replay status.
-   Tenant scope.
-   Wallet/key reference match.
-   Exact digest/message match.
-   Algorithm/curve match.
-   Cluster/quorum constraints.
-   Operation type and scope.
-   Signing request/session ID match.
-   Key status permits signing.

Where MPCIUM supports participant-side authorization/authorizers,
configure and test it. The gateway check alone must not be described as
participant-level verification.

## 7.4 MPCIUM authorizer feature

The upstream project documents an optional authorization layer in which
trusted authorizers sign keygen, signing or resharing requests. It is
described as disabled by default.

Inspect the exact implementation and determine:

-   Which operations are covered.
-   Supported authorizer algorithms.
-   Exact payload signing format.
-   How required authorizers are configured.
-   How signatures are transmitted by clients.
-   Whether all nodes independently enforce the same authorizer set.
-   How authorizer key rotation/revocation works.
-   What happens when an authorizer is unavailable.
-   Whether authorization can be configured per node and how
    configuration drift is prevented.

Do not assume that MPCIUM authorizer signatures automatically equal
COFFER's complete tenant/policy/approval authorization. COFFER must
still create and validate its own transaction-bound grant. If MPCIUM's
authorizer feature can enforce a compatible grant signature, integrate
it without weakening either boundary.

## 7.5 Replay and concurrency controls

-   Persist grant/nonce consumption state in a durable store.
-   Enforce one-time use atomically.
-   Use a unique constraint for grant ID/nonce scope.
-   Reject duplicate signing request IDs with changed payloads.
-   Make retries safe: a retry must retrieve the existing operation
    result or status, not trigger an uncontrolled second signature.
-   Define behavior for timeout where the signer may have completed but
    the response was lost.
-   Never blindly retry a signing operation if the provider's operation
    status is unknown.

------------------------------------------------------------------------

# 8. Key registry and lifecycle

## 8.1 Key registry purpose

Create a COFFER-owned registry that maps a stable COFFER key identity to
the provider's key reference and public metadata.

The registry must not contain private shares.

## 8.2 Key record fields

At minimum:

-   COFFER key ID.
-   Tenant/workspace ID.
-   MPC provider name (`mpcium`).
-   MPCIUM key reference.
-   MPC cluster ID and version.
-   Public key bytes and encoding.
-   Algorithm and curve.
-   Derivation profile/path metadata if validated.
-   Key generation operation ID.
-   Key lifecycle status.
-   Created/updated timestamps.
-   Created-by actor.
-   Optional wallet association.
-   Safe metadata.

Do not store:

-   Private key.
-   MPC key share.
-   Presignature.
-   Protocol nonce.
-   Participant secret.
-   Initiator private identity.
-   Raw secret event payload.

## 8.3 Key lifecycle states

Define and test explicit states, for example:

-   `REQUESTED`
-   `GENERATING`
-   `ACTIVE`
-   `DEGRADED` (if cluster/participant health affects safe availability)
-   `DISABLED`
-   `RETIRED`
-   `FAILED`

Only `ACTIVE` keys with a healthy, permitted cluster should be eligible
for signing.

Do not allow an ordinary operator to reactivate a retired key without a
documented privileged workflow.

## 8.4 Key generation workflow

1.  Authenticate caller and resolve tenant.
2.  Verify permission to create wallet/key.
3.  Validate requested algorithm/curve against the approved capability
    matrix.
4.  Create an idempotent key operation record.
5.  Resolve the selected MPCIUM cluster.
6.  Request key generation through the signer gateway/provider.
7.  Track asynchronous result if the client uses event callbacks.
8.  Validate result shape and public key encoding.
9.  Persist provider key reference and public metadata only.
10. Mark key active only after all validation passes.
11. Write audit event and outbox event.
12. Return COFFER key ID and public metadata.

If MPCIUM returns an invalid result or times out with unknown operation
status, do not create an active key record. Reconcile operation status
before retrying.

## 8.5 Key maintenance and retirement

Support safe administrative states and controls:

-   Disable key from future signing.
-   Retire key with reason.
-   Record provider operation status.
-   Record participant/cluster version metadata.
-   Track replacement/migration relationships if a new key is generated.
-   Keep historical public key and audit metadata for old
    addresses/transactions.

Resharing, participant replacement, key refresh and cluster migration
are conditional capabilities. Implement only after exact upstream
support and recovery behavior are proven. If not supported, define a
controlled migration to a newly generated wallet/key and document that
the address changes.

------------------------------------------------------------------------

# 9. MPC cluster and participant management

## 9.1 Cluster registry

Create COFFER metadata for:

-   Cluster ID and name.
-   Provider (`mpcium`).
-   MPCIUM version/commit.
-   Network/environment.
-   Participant count.
-   Threshold.
-   Supported algorithms.
-   Configuration fingerprint.
-   Status.
-   Created/updated timestamps.
-   Operational notes.

Do not persist raw node secrets or private identity files.

## 9.2 Participant registry

For each participant, record:

-   Stable participant/node ID.
-   Cluster ID.
-   Public node identity/fingerprint.
-   Configured endpoint or internal service reference where appropriate.
-   Version.
-   Health status and last health check.
-   Last seen timestamp.
-   Maintenance/disabled state.
-   Safe metadata.

Do not expose internal node addresses to tenant-facing APIs.

## 9.3 Health and readiness

Provide operator-facing cluster status:

-   Cluster reachable/unreachable.
-   Participant count and configured quorum.
-   Healthy participant count if upstream health information supports
    it.
-   NATS/Consul dependency health where available.
-   MPCIUM version.
-   Last successful keygen.
-   Last successful test-sign operation.
-   Current maintenance/degraded state.

A generic process health check is not proof that threshold signing can
complete. Distinguish node health, quorum availability and actual test
operation evidence.

## 9.4 Failure behavior

Test:

-   One participant unavailable.
-   Fewer than threshold participants available.
-   NATS unavailable.
-   Consul unavailable if required by configured discovery.
-   MPCIUM process restart.
-   Node state unavailable/corrupt in a disposable test environment.
-   Client timeout.
-   Duplicate operation ID.
-   Result event delivered late.
-   Adapter restart while operation is running.

COFFER must fail closed when quorum or authorization cannot be verified.
It must not silently lower the threshold.

------------------------------------------------------------------------

# 10. Vault accounts, child vaults and EOA MPC wallets

## 10.1 Logical vault account

A COFFER vault account is an off-chain grouping of EOA wallets and
asset/network records.

Implement:

-   Create vault account.
-   List/search/paginate vault accounts.
-   Get vault account details.
-   Rename.
-   Hide/unhide in the console.
-   Activate/archive status as defined by the product.
-   Customer reference and safe metadata.
-   Tenant ownership and audit history.

**Creating a vault account must not:**

-   Generate an MPC key.
-   Create a wallet.
-   Generate a blockchain address.
-   Deploy a contract.
-   Transfer assets.
-   Create a separate MPC cluster.

## 10.2 Optional child vaults

Child vaults are optional logical grouping records.

Use them only where there is a real customer organizational need, such
as treasury segmentation or business-unit separation.

Requirements:

-   Parent vault ID.
-   Tenant ID.
-   Name/label.
-   Status.
-   Metadata.
-   Audit history.
-   Permission inheritance rules explicitly defined.

Do not create a child vault per transaction or per asset automatically.

## 10.3 EOA MPC wallet

A COFFER wallet is a logical custody object associated with an MPC key.
It is not inherently limited to one blockchain network. The same MPC key
may be associated with multiple network-specific address records when
the key algorithm, derivation method, address encoding and signing
behavior are compatible and have passed the capability gates below.

Separate these concepts in the data model:

1.  `MpcKeyReference`: the provider-managed cryptographic signing key.
2.  `Wallet`: the logical custody object controlled by that MPC key.
3.  `WalletAddress`: a chain/network-specific public address derived
    from the key or from a verified child-key derivation.
4.  `Network`: a configured blockchain environment, including mainnet
    and testnet/devnet variants.
5.  `WalletNetworkAssociation`: an explicit association between a wallet
    and a supported network/address context, if this is not represented
    directly by `WalletAddress`.

Implement:

-   Create a wallet explicitly and associate it with a tenant/workspace
    and logical vault account.
-   Associate the wallet with one MPC key reference.
-   Permit multiple network/address associations for that wallet.
-   Record the key algorithm/curve and derivation profile independently
    from the network.
-   Record each network association's network ID, environment, address,
    address type and capability status.
-   Track lifecycle and activation separately for the wallet and each
    address/network association.
-   Support labels, customer references, creator/audit metadata and
    hide/archive flags where required.
-   Prevent a network association from being enabled until its
    derivation and signing compatibility gates have passed.

Do not create a new MPC key automatically for every EVM network. Do not
assume that one key can support every chain. Do not implement
contract-wallet types or deployment state.

## 10.4 Wallet creation sequence

1.  Caller authenticates.
2.  Tenant/workspace and vault account are validated.
3.  Permission to create wallet is checked.
4.  Requested network/algorithm is checked against capability registry.
5.  Idempotency key is validated.
6.  Key operation is created or existing operation is resumed.
7.  MPCIUM-backed key is generated through the signer gateway.
8.  Public key is independently validated.
9.  Derivation/address capability is checked.
10. Address is derived only using an approved and tested scheme.
11. Wallet and address records are persisted transactionally.
12. Audit and outbox events are written.
13. API returns wallet ID, address and safe key metadata.

If derivation is not verified, the wallet may remain in a pending state
without a deposit address. Do not fabricate one.

## 10.5 Address records

Store:

-   Address ID.
-   Tenant/workspace ID.
-   Vault account ID.
-   Wallet ID.
-   Network ID.
-   Asset association if appropriate.
-   Address string.
-   Address type/script type where relevant.
-   Public key reference/metadata.
-   Derivation path/profile only if verified.
-   Address index/change branch only if the scheme supports it.
-   Label/customer reference.
-   Status.
-   Created-at.
-   Validation evidence.

Never store a private key with an address.

## 10.6 Address derivation gate

MPCIUM's repository describes a required shared `chain_code` for HD
wallet functionality. Verify exact implementation details before using
it.

Prove:

-   The exact derivation algorithm.
-   Chain-code generation and distribution requirements.
-   Whether every node must use identical chain-code material.
-   How chain-code is protected and backed up.
-   Path syntax and supported branches.
-   Whether child public-key derivation is performed consistently by the
    MPC protocol.
-   Whether a derived public key matches an independent known test
    vector.
-   Whether different nodes and clients derive identical results.
-   Whether the selected derivation is appropriate for each target
    chain.

Do not store the chain code as ordinary application metadata or expose
it through the API. Do not treat chain code as a private key, but still
protect it as sensitive derivation material according to upstream
design.

If HD derivation is not proven, disable it. Use an explicitly approved
per-key/per-address strategy instead of inventing derivation logic.

## 10.7 Address validation

Implement chain-specific validation only for networks that have passed
the derivation gate.

For EVM:

-   Validate address length and hex format.
-   Validate checksum policy.
-   Bind address to correct network context.
-   Verify public-key-to-address derivation using known vectors.

For Bitcoin:

-   Do not implement address derivation in this part unless the selected
    MPC key format and script type have been separately approved.
    Bitcoin transaction support is Part 5.

For Solana:

-   Do not enable Ed25519 address generation until MPCIUM Ed25519
    behavior, public-key output, derivation behavior and Solana
    base58-address encoding are proven. Solana rollout is gated.

For TRON:

-   Verify the exact secp256k1 public-key-to-address derivation,
    Keccak-256 behavior, TRON address prefix/checksum and Base58Check
    encoding. Do not assume EVM address formatting is interchangeable
    with TRON address formatting.
-   Verify MPC signing output can be serialized and verified for the
    TRON transaction-signing format before enabling transaction signing
    in a later part.

For BNB Smart Chain:

-   Use the EVM-compatible secp256k1 address derivation path only after
    the EVM capability gate passes.
-   Mainnet and testnet are distinct network associations even though
    the same EVM address is normally used for the same public key.

Do not accept a generic "valid hex string" as proof of a valid
blockchain address. A syntactically valid address is not proof that
MPCIUM can derive or sign for that chain.

------------------------------------------------------------------------

# 11. External wallet references and allowlist foundation

Part 2 may create the core records and validation interfaces needed by
Part 4 policy enforcement.

## 11.1 External wallet reference

Represent an address not controlled by COFFER.

Fields:

-   Tenant/workspace.
-   Network.
-   Address.
-   Label.
-   Customer/reference metadata.
-   Status.
-   Ownership verification evidence if required by product policy.
-   Allowlist state.
-   Created/updated actor and timestamps.

Do not claim COFFER controls or can sign for an external wallet.

## 11.2 Destination allowlist foundation

Implement:

-   Create destination record.
-   Validate address format for the selected network.
-   Associate label and owner/reference.
-   Activate/deactivate allowlist entry.
-   Audit changes.
-   Tenant isolation.

Part 4 will implement policy evaluation and enforce destination
allowlists during transaction authorization. Part 2 must not imply that
merely creating an allowlist record enforces every transfer.

------------------------------------------------------------------------

# 12. Data model and migrations

## 12.1 Required Part 2 entities

Adapt existing Part 1 schema and naming. Avoid duplicate models.

Create models for:

-   `MpcProvider`
-   `MpcCluster`
-   `MpcParticipant`
-   `MpcOperation`
-   `MpcKeyReference`
-   `SignerServiceIdentity` or equivalent non-secret service metadata
-   `SigningAuthorizationGrant` metadata / nonce-consumption record
-   `VaultAccount`
-   `ChildVault` or parent relationship if required
-   `Wallet`
-   `WalletAddress`
-   `ExternalWalletReference`
-   `DestinationAllowlistEntry`

## 12.2 Key security constraints

-   `MpcKeyReference` stores provider references and public metadata
    only.
-   Private shares and protocol state remain in MPCIUM node-local
    storage.
-   Do not store plaintext initiator private keys or authorizer private
    keys in MySQL.
-   Grant storage should retain only the signed grant or its safe
    digest/metadata according to the threat model; protect signing keys
    separately.
-   Nonce consumption must be atomic and unique.
-   Provider operation IDs must be unique within the relevant
    provider/cluster scope.
-   Key references must be unique and tenant-scoped according to the
    domain model.
-   Wallet creation and address creation must be idempotent.
-   Address uniqueness must be scoped correctly by network and address
    semantics.
-   Use migrations; do not reset or destructively rewrite Part 1 data.

## 12.3 Suggested state and uniqueness rules

Define unique constraints for:

-   Provider + cluster + provider operation ID.
-   Provider + cluster + MPCIUM key reference.
-   Tenant + idempotency scope + idempotency key.
-   Tenant + wallet external reference where provided.
-   Network + normalized address where the network/address rules permit.
-   Grant ID and consumed nonce.
-   Tenant + vault name only if product requirements require uniqueness;
    otherwise allow duplicate display names.

Do not assume all blockchain addresses are case-sensitive or
case-insensitive in the same way. Normalize according to network rules
while retaining the canonical display form.

------------------------------------------------------------------------

# 13. APIs and frontend

## 13.1 Tenant-facing APIs

Implement real, permission-protected endpoints for:

### Vault accounts

-   Create.
-   List/search/paginate.
-   Get.
-   Rename.
-   Hide/unhide.
-   Optional child grouping operations.

### Wallets

-   Create EOA MPC wallet.
-   List/search/paginate.
-   Get wallet details.
-   Get associated addresses.
-   Update labels/metadata.
-   Archive/disable where permitted.

### External wallet references

-   Create.
-   List/get.
-   Update label/metadata.
-   Enable/disable allowlist state.

### Key/operation visibility

-   Get safe key metadata associated with a wallet.
-   Get key generation operation status.
-   Do not expose MPCIUM internal key shares or node data.

## 13.2 Operator-only APIs

Implement internal/admin endpoints for:

-   MPC provider status.
-   MPC cluster list/detail.
-   Participant health summary.
-   MPC operation list/detail.
-   Key reference lifecycle controls.
-   Test operation diagnostics.
-   Cluster maintenance/disable controls.

Restrict these endpoints to dedicated security/operations permissions.
Do not expose node management controls to ordinary tenant users.

## 13.3 Signer gateway APIs

Keep internal-only, service-authenticated endpoints separate from public
tenant APIs.

Public API must never accept a raw arbitrary digest and forward it to
the signer gateway as an unrestricted signing operation.

## 13.4 React console pages

Implement real UI screens:

1.  Vault accounts list/detail/create/rename/hide.
2.  Optional child-vault grouping.
3.  Wallet list/detail/create.
4.  Wallet address list and address metadata.
5.  External wallet references and destination allowlist.
6.  MPC cluster overview for privileged operators.
7.  MPC participant health for privileged operators.
8.  MPC operation history and safe error details.
9.  Key metadata/lifecycle view.
10. Signer provider health and test-operation diagnostics.

UI requirements:

-   Clear distinction between a logical vault account and a
    wallet/key/address.
-   Creating a vault account must not imply a key/address has been
    created.
-   Display wallet type as EOA MPC.
-   Do not show a private key export/download action.
-   Do not display MPC share files, initiator secrets, authorizer
    secrets, chain-code or raw protocol payloads.
-   Show pending/failed keygen state accurately.
-   Never show a fabricated address or "wallet ready" before address
    validation succeeds.
-   Enforce role-aware controls and backend permissions.

------------------------------------------------------------------------

# 14. Testing and security verification

## 14.1 Provider contract tests

Run the same contract test suite against:

-   Mock provider.
-   Real MPCIUM provider in local integration environment.

Test:

-   Key creation success/failure.
-   Operation timeout.
-   Unknown operation status.
-   Malformed provider result.
-   Invalid public key encoding.
-   Unsupported curve.
-   Unsupported derivation.
-   Sign operation success.
-   Invalid signature result.
-   Provider unavailable.
-   Quorum unavailable.
-   Duplicate operation ID.
-   Concurrent requests and result routing.

## 14.2 Cryptographic verification tests

For every enabled algorithm:

-   Use known public-key and signature test vectors.
-   Independently verify signatures outside the MPCIUM client path.
-   Verify the signature matches the exact message/digest.
-   Verify signature encoding and canonicalization.
-   Verify the public key is the expected key.
-   Verify wrong digest fails verification.
-   Verify wrong public key fails verification.
-   Verify tampered signature fails verification.

Do not assume ECDSA signature bytes are directly usable by every chain
adapter. Chain-specific encoding and digest rules are handled in Part
3/5.

## 14.3 Authorization tests

Prove that:

-   Missing grant is rejected.
-   Invalid grant signature is rejected.
-   Expired grant is rejected.
-   Wrong audience is rejected.
-   Wrong tenant is rejected.
-   Wrong wallet/key reference is rejected.
-   Wrong digest/message is rejected.
-   Wrong algorithm is rejected.
-   Wrong cluster/quorum is rejected.
-   Reused nonce is rejected.
-   Reused signing request with altered payload is rejected.
-   Disabled/retired key is rejected.
-   Unauthenticated service caller is rejected.
-   Public API cannot directly access MPCIUM or signer internals.

## 14.4 Node and cluster tests

-   Node startup and graceful shutdown.
-   Node restart with persisted state.
-   Participant unavailable.
-   Quorum lost.
-   NATS failure.
-   Consul failure where required.
-   Client restart during operation.
-   Duplicate/late result event.
-   Backup and restore in an isolated disposable test.
-   Configuration mismatch across participants.

## 14.5 Data leakage tests

Search logs, database rows, API responses and frontend bundles for:

-   Private key shares.
-   Initiator private keys.
-   Authorizer private keys.
-   Protocol nonces.
-   Pre-signatures.
-   Secret passwords.
-   Raw credentials.
-   Chain-code values.
-   Sensitive MPC payloads.

The test must prove that sensitive material does not enter COFFER's
ordinary application data plane.

------------------------------------------------------------------------

# 15. Part 2 execution checklist

## Source verification

-   [x] Verify Part 1 exit gate and regression tests.
-   [x] Record MPCIUM repository URL, exact commit, version and license.
-   [x] Inspect README, INSTALLATION, SETUP, SECURITY, config templates and source.
-   [x] Inspect Go client and TypeScript client.
-   [x] Inspect keygen/signing event schemas and result routing.
-   [x] Inspect initiator and authorizer authentication.
-   [x] Inspect DKG, signing, supported curves and signature encoding.
-   [x] Inspect HD derivation and chain-code behavior.
-   [x] Inspect Badger persistence, backup, restart and recovery.
-   [x] Create capability matrix with source and executable evidence.

## Local MPCIUM environment

-   [x] Verify Go toolchain and MPCIUM build.
-   [x] Verify NATS health.
-   [x] Verify Consul health.
-   [x] Generate peer configuration using verified CLI options.
-   [x] Generate node identities using verified CLI options.
-   [x] Generate initiator identity using verified CLI options.
-   [x] Configure node-local Badger paths and protected passwords.
-   [x] Configure threshold and chain-code only according to verified documentation.
-   [x] Start nodes using verified native commands.
-   [x] Verify participant registration and cluster health.
-   [x] Test node restart and state persistence.

## COFFER signer integration

-   [x] Define JavaScript `SignerProvider` contract with JSDoc and runtime validation.
-   [x] Implement mock provider for tests only.
-   [x] Implement real MPCIUM adapter using the verified official client path.
-   [x] Use Go bridge only if justified by client/API validation.
-   [x] Implement unique client ID/result routing.
-   [x] Normalize provider errors and timeouts.
-   [x] Implement signer gateway as a separately controlled internal process.
-   [x] Add internal service authentication.
-   [x] Ensure public API cannot access MPCIUM directly.

## Authorization and key lifecycle

-   [x] Implement transaction-bound authorization grant structure.
-   [x] Implement signature, audience, expiry and tenant checks.
-   [x] Implement key/wallet/digest/algorithm/session binding.
-   [x] Implement nonce/replay protection with atomic persistence.
-   [x] Verify MPCIUM authorizer feature and integrate only if appropriate.
-   [x] Implement MPC cluster and participant metadata.
-   [x] Implement key generation operation tracking.
-   [x] Implement non-secret key reference registry.
-   [x] Prove no private share or protocol secret is persisted by COFFER.
-   [x] Implement key disable/retire controls.
-   [x] Keep resharing disabled until verified.

## Vault and wallet custody

-   [x] Implement logical vault accounts.
-   [x] Implement optional child-vault grouping only where required.
-   [x] Implement EOA MPC wallet records.
-   [x] Implement explicit wallet creation workflow.
-   [x] Implement address derivation only after derivation gate passes.
-   [x] Implement network-specific address validation.
-   [x] Implement external wallet references and allowlist records.
-   [x] Implement safe APIs and React console pages.
-   [x] Ensure vault creation does not create keys, addresses or contracts.

## Verification

-   [x] Run provider contract tests.
-   [x] Run real local MPCIUM keygen test.
-   [x] Run real local MPCIUM signing test.
-   [x] Independently verify the signature.
-   [x] Run authorization-negative tests.
-   [x] Run replay/concurrency tests.
-   [x] Run participant/quorum failure tests.
-   [x] Run restart and recovery tests.
-   [x] Run Part 1 regression tests.
-   [x] Run frontend build/tests and backend tests.
-   [x] Verify secrets are absent from DB, logs and API responses.

------------------------------------------------------------------------

# 16. Part 2 exit gate --- evidence required

Part 2 is complete only when all mandatory evidence is supplied.

1.  **Source-pinned MPCIUM:** exact commit/version and
    dependency/license report recorded.
2.  **Capability matrix:** every claimed MPCIUM capability is backed by
    source inspection and tests.
3.  **Local cluster:** MPCIUM nodes run and participant health/quorum is
    demonstrated.
4.  **Real DKG:** COFFER triggers a real MPCIUM key generation operation
    and receives validated public key/reference.
5.  **Key secrecy:** COFFER stores only key references and public
    metadata; no private shares enter COFFER storage.
6.  **Real signature:** COFFER requests a test signature through the
    signer gateway and MPCIUM.
7.  **Independent verification:** signature verifies against the
    expected public key and exact message/digest.
8.  **Authorization:** missing, invalid, expired, altered and replayed
    grants are rejected.
9.  **Service boundary:** public API cannot call MPCIUM directly.
10. **Vault semantics:** vault account creation creates no key, address
    or contract.
11. **EOA wallet:** explicit wallet creation links a validated MPC key
    and supported address.
12. **Derivation gate:** HD derivation is proven or disabled; no
    unsupported derivation is silently implemented.
13. **Failure handling:** quorum loss, node restart, provider timeout
    and result-routing tests pass.
14. **Regression:** all Part 1 tests still pass.
15. **No unsupported claims:** resharing, recovery, Bitcoin, Solana or
    other chain capabilities are not advertised unless separately
    proven.

------------------------------------------------------------------------

# 17. Required Part 2 completion report

Return:

``` text
COFFER — PART 2 COMPLETION REPORT

1. Part 1 regression result
2. MPCIUM repository URL, commit SHA and version
3. MPCIUM license and dependency/SBOM status
4. Capability matrix summary (supported / unsupported / unknown)
5. Local node topology and threshold configuration
6. NATS and Consul health evidence
7. MPCIUM client integration choice (TypeScript client or Go bridge) and reason
8. SignerProvider contract and adapter files
9. Signer gateway API and service authentication
10. Authorization grant format and replay-protection evidence
11. Real DKG operation ID and public-key validation evidence
12. Real signing operation ID and independent signature verification evidence
13. Key registry and database migrations
14. Vault account, EOA wallet and address APIs/UI
15. Address derivation capability and test-vector evidence
16. Node restart/quorum/failure test results
17. Security data-leakage test results
18. Files created/modified
19. Commands used to start/stop local development services
20. Environment variables and secret files required
21. Known gaps and disabled capabilities
22. Part 2 exit-gate checklist with evidence
```

Do not include secret values, private identity files, passwords, key
shares or raw sensitive protocol payloads in the report.

------------------------------------------------------------------------

# 18. Explicit exclusions and hand-off to Part 3

Part 2 must not implement:

-   EVM transaction construction, fee estimation or broadcast.
-   Bitcoin PSBT/UTXO transaction construction.
-   Solana transaction construction.
-   Blockchain indexers and deposit detection.
-   Production policy engine or multi-user approval workflow.
-   Public arbitrary-digest signing endpoint.
-   Smart contracts or contract wallets.
-   Token mint/burn or tokenization.
-   Unverified MPCIUM resharing/recovery.
-   Mainnet signing.

Part 2 creates the prerequisites for Part 3:

-   EOA MPC key registry.
-   Wallet and address records.
-   Validated public-key/signature interfaces.
-   Signer gateway.
-   Transaction-bound signing authorization primitive.
-   Network-aware wallet metadata.
-   Provider operation tracking.
-   Audit/outbox events.

**Next document:**
`COFFER_PART_03_EVM_NETWORKS_BALANCES_AND_TRANSACTIONS.md`. Part 3 will
build chain-specific EVM transaction construction, balance/indexing,
deposits, transaction lifecycle, signature serialization/verification
and broadcast on top of the wallet and signer foundations created here.

------------------------------------------------------------------------

# 19. Source references

Use these as starting points and verify the exact version/commit before
implementation:

-   COFFER Digital Asset Custody Blueprint v0.5 --- MPC platform, key
    management, signing security, vault model and wallet lifecycle.
-   MPCIUM upstream repository: https://github.com/fystack/mpcium
-   MPCIUM documentation: https://docs.fystack.io/mpcium
-   MPCIUM Go package documentation:
    https://pkg.go.dev/github.com/fystack/mpcium
-   MPCIUM TypeScript client:
    https://github.com/fystack/mpcium-client-ts
-   Binance threshold signature library:
    https://github.com/bnb-chain/tss-lib

The upstream README and documentation describe MPCIUM features, but
COFFER must validate the exact code, client, configuration and
operational behavior it pins. Public availability does not itself
constitute an independent security audit or production approval.

**END OF PART 2**

# 20. Revision 1.1 --- multi-chain and test-network wallet architecture

This section is a mandatory update to the original Part 2 specification.
If any earlier paragraph implies that a wallet belongs to exactly one
network, this section takes precedence.

## 20.1 Required blockchain and environment coverage

COFFER's product architecture must model mainnet and testnet/devnet as
separate network configurations. The initial target matrix is:

  -----------------------------------------------------------------------
  Blockchain family       Production network      Test/development
                                                  networks
  ----------------------- ----------------------- -----------------------
  Ethereum                Ethereum Mainnet        Sepolia

  Solana                  Solana Mainnet Beta     Devnet and Testnet

  TRON                    TRON Mainnet            Nile; Shasta may be
                                                  configured as an
                                                  additional test
                                                  environment

  BNB Smart Chain         BNB Smart Chain Mainnet BNB Smart Chain Testnet
  -----------------------------------------------------------------------

Each environment is a distinct `Network` record. Do not represent
Ethereum Sepolia as a separate blockchain family, and do not treat a
testnet as a different wallet type.

The exact RPC URLs, explorer URLs, chain identifiers, network
identifiers, address formats, native-asset metadata, confirmation
thresholds and operational status must live in environment-specific
network configuration. Never hardcode provider API keys or secrets in
the frontend or source repository.

## 20.2 Network registry requirements

The network registry must distinguish at least:

-   `blockchain`: `ETHEREUM`, `SOLANA`, `TRON`, `BNB_SMART_CHAIN`
-   `networkEnvironment`: `MAINNET`, `TESTNET`, `DEVNET`
-   `networkCode`: stable COFFER identifier, for example
    `ethereum-mainnet`, `ethereum-sepolia`, `solana-mainnet`,
    `solana-devnet`, `solana-testnet`, `tron-mainnet`, `tron-nile`,
    `tron-shasta`, `bnb-mainnet`, `bnb-testnet`
-   `chainId`: where the protocol defines one (EVM networks)
-   `genesisHash` or equivalent network fingerprint where appropriate
-   RPC endpoint configuration and provider health
-   explorer base URL
-   native asset symbol and decimals
-   address encoding/validation profile
-   supported key curve and signing algorithm
-   confirmation/finality policy
-   enabled/disabled state and rollout status

Use stable IDs rather than relying on display names. A network must be
uniquely identified by its protocol-specific identity; do not assume a
chain ID alone is globally unique across all blockchain families.

## 20.3 Key-to-network compatibility rules

The following are architecture targets, not claims that the currently
checked-out MPCIUM version has already passed the required tests.

**EVM-compatible networks --- Ethereum and BNB Smart Chain**

-   The same secp256k1 public key will normally map to the same EVM
    address across Ethereum Mainnet, Sepolia, BNB Smart Chain Mainnet
    and BNB Smart Chain Testnet.
-   Store a distinct wallet/network association for each environment.
-   The address string may be identical across these EVM networks, but
    balances, transaction history, nonces, RPC configuration, chain IDs,
    confirmations and transaction state are network-specific.
-   Do not create four independent MPC keys merely to support these four
    networks unless a tenant explicitly requests separate custody keys
    or a security policy requires it.
-   Confirm MPCIUM's public-key output, derivation and ECDSA signature
    compatibility before enabling this path.

**TRON**

-   TRON uses a secp256k1-based account/signing path, but its address
    derivation and encoding are not identical to the EVM `0x` address
    representation.
-   A secp256k1 key may be reusable only after COFFER verifies the
    TRON-specific public-key-to-address algorithm and signature format.
-   Mainnet, Nile and any configured Shasta environment require separate
    network associations and independent transaction state.

**Solana**

-   Solana uses Ed25519 public keys and signatures. It must not reuse an
    EVM secp256k1 key as if it were compatible.
-   Solana wallet associations require a separately generated or
    otherwise verified Ed25519 MPC key reference.
-   Devnet, Testnet and Mainnet Beta are separate network associations.
-   Do not enable Solana wallet creation until MPCIUM's Ed25519 keygen,
    public-key export, signing, derivation and Solana serialization
    paths have been proven with executable tests.

**Important MPCIUM limitation:** support for a curve or signature
algorithm does not by itself prove HD derivation, chain-code handling,
BIP-32/SLIP-0010 compatibility, address derivation, transaction
serialization or chain-specific signing compatibility. Verify each
capability independently. Do not claim one universal MPC key can produce
every chain's address.

## 20.4 Wallet and address data-model changes

Review the Part 2 Prisma schema so the relationships support:

``` text
Tenant
  └── VaultAccount
       └── Wallet
            └── MpcKeyReference
            └── WalletAddress (one-to-many)
                 ├── Network: Ethereum Mainnet
                 ├── Network: Ethereum Sepolia
                 ├── Network: BNB Mainnet
                 ├── Network: BNB Testnet
                 ├── Network: TRON Mainnet
                 ├── Network: TRON Nile
                 ├── Network: Solana Mainnet
                 └── Network: Solana Devnet / Testnet
```

This diagram illustrates the logical relationship only. Solana may
require a different MPC key because it uses Ed25519; model that through
an explicit wallet-to-key association strategy rather than forcing
incompatible curves into one key record.

Required schema behavior:

-   `Wallet` must not have a single mandatory `networkId` as its only
    network representation.
-   `WalletAddress` must reference exactly one `Network`.
-   One wallet may have many `WalletAddress` records.
-   A wallet address must reference the key reference and derivation
    profile that actually produced it.
-   If a wallet supports multiple MPC keys because of curve boundaries,
    represent that explicitly with a `WalletKeyAssociation` or
    equivalent relation, including purpose, curve, derivation profile
    and status.
-   Enforce uniqueness on `(networkId, normalizedAddress)` according to
    that network's address semantics.
-   Enforce idempotency for
    `(walletId, networkId, derivationProfile,   addressIndex)` when
    those derivation concepts are supported.
-   Do not assume an address is globally unique across networks.
-   Store the canonical address and a network-aware normalized form.
-   Keep key references tenant-scoped and prevent cross-tenant
    association.

Use additive migrations. Preserve existing Part 2 wallet and address
records. If the current schema has `Wallet.networkId`, migrate it into
an explicit association/address relation without data loss; retain a
compatibility field temporarily only if existing application code
requires it, and document its deprecation.

## 20.5 Mainnet/testnet safety boundaries

-   Testnet and devnet must be explicit environment values, not inferred
    from an RPC URL or user-supplied label.
-   Never allow a testnet configuration to be silently replaced with a
    mainnet RPC endpoint.
-   Every signing authorization grant must bind the exact network ID and
    environment.
-   A transaction authorized for Sepolia must not be replayable on
    Ethereum Mainnet, even if the transaction payload is otherwise
    similar.
-   For EVM signing, bind the EIP-155 chain ID and transaction type into
    the immutable transaction intent and authorization grant.
-   Network-specific nonce state, balances, transaction IDs and
    confirmation rules must never be shared between mainnet and testnet.
-   UI must visibly label testnet/devnet and mainnet contexts.
-   Testnet keys and wallets must not be promoted to mainnet by changing
    a network field. Mainnet activation requires a separately approved
    operational policy and the correct network association.
-   Keep mainnet signing disabled until the later production readiness
    gate, even if mainnet address derivation has passed.
-   Do not use real funds or production credentials in test
    environments.

## 20.6 Part 2 acceptance tests added by this revision

Add tests proving:

1.  One verified secp256k1 key can be associated with Ethereum Mainnet
    and Sepolia only after the same address derivation passes known
    vectors.
2.  The same verified EVM key can be associated with BNB Mainnet and BNB
    Testnet, while balances and transaction state remain isolated.
3.  TRON address derivation uses TRON-specific encoding and known test
    vectors; it is not accepted through generic EVM validation.
4.  Solana requires an Ed25519-compatible key and rejects a secp256k1
    key reference.
5.  A wallet can have multiple `WalletAddress` records across networks.
6.  Duplicate `(networkId, normalizedAddress)` records are rejected
    according to network-specific normalization rules.
7.  A signing grant for one network cannot authorize signing on another
    network or environment.
8.  Mainnet and testnet RPC configurations cannot be confused by network
    display names.
9.  MPCIUM derivation/signing capabilities are marked `UNVERIFIED`,
    `VERIFIED` or `DISABLED` per chain/network profile based on
    evidence, not optimistic configuration.
10. Existing Part 1 and Part 2 regression tests continue to pass after
    additive schema migration.

## 20.7 Handoff impact

Part 3 must implement Ethereum Mainnet and Sepolia as separate EVM
network configurations, and must not assume the wallet is tied to one
network. BNB Smart Chain Mainnet/Testnet should use the same EVM
network-adapter abstraction but separate network records and chain IDs.
TRON and Solana remain explicitly gated for their later chain-specific
implementation.

The Part 3 network registry and transaction intent must preserve the
same multi-network wallet relationship and bind every transaction to one
exact network/environment.

**End of Revision 1.1**
