# COFFER Digital Asset Custody Infrastructure
## Comprehensive Technical Implementation Plan (v1.1)
*Aligned with COFFER Digital Asset Custody Blueprint v0.5 (11 November 2026)*

---

### Executive Summary & Architecture Synthesis

COFFER is an independent, self-hosted digital asset custody platform and transaction control plane engineered to provide institutional-grade key isolation, configurable policy governance, and seamless API compatibility with the Fireblocks Platform API (205 endpoints across 33 categories) without paid SaaS subscriptions.

#### Strategic Principles (v0.5 Update)
1. **$0 Software Licensing Baseline**: Base platform components are built exclusively on permissive open-source frameworks (MIT, Apache-2.0, BSD-3-Clause). No proprietary custody SDKs or recurring seat/volume licenses.
2. **Option A MPC Architecture with MPCIUM Reuse**: COFFER owns and operates the custody control plane, tenant and wallet domain, policy and approval workflows, transaction authorization, key-reference registry, deployment governance, monitoring, audit, and recovery operations. Rather than rewriting threshold-cryptography mathematics from scratch, COFFER reuses and evaluates the public, open-source **MPCIUM node/engine** (Apache-2.0, Go) and its underlying **`bnb-chain/tss-lib`** (MIT) as the initial MPC node cluster candidate.
3. **Strict Signer-Provider Isolation Boundary**: MPCIUM is integrated strictly behind COFFER’s `SignerProvider` interface and isolated `coffer-signer-gateway`. MPCIUM handles DKG ceremonies and threshold signing over an encrypted NATS mesh; it **never** becomes the policy engine or the source of tenant authorization decisions. CGGMP21 and FROST are retained as fallback research options.
4. **EOA-Only Custody Model**: Custody addresses are standard Externally Owned Accounts (EOAs). Vault accounts are logical off-chain groupings. No custom smart contract deployments or account-abstraction wallets are mandated for core custody.
5. **Digest-Bound Authorization Grants**: MPC nodes operate as isolated security daemons that compute signatures only when supplied with an independently verified, cryptographically signed, short-lived authorization grant bound to the exact transaction intent, chain ID, and payload digest.
6. **Separation of Concerns**: Authoritative custody state (`coffer_db`) is strictly isolated from blockchain indexing engines (`coffer_indexer_db`). The financial ledger enforces immutable double-entry accounting reconciled continuously against raw chain evidence.

```
                              +---------------------------------------+
                              |      Customer Integration Layer       |
                              |   (Fireblocks SDK / REST Clients)     |
                              +---------------------------------------+
                                                  |
                                    HTTPS / TLS 1.3 (Bearer JWT)
                                                  v
+---------------------------------------------------------------------------------------------------+
| coffer-api (Express.js Modular Monolith)                                                          |
|                                                                                                   |
|  +--------------------------------+   +--------------------------------+   +-------------------+  |
|  |   Fireblocks Route Facade      |   |    COFFER Extension APIs       |   |  Auth & API Key   |  |
|  |  (205 Routes, Request Transf.) |   |  (/workspaces, /wallets, /tap) |   |  (JWT/HMAC Engine)|  |
|  +--------------------------------+   +--------------------------------+   +-------------------+  |
|                                                  |                                                |
|  +-----------------------------------------------+---------------------------------------------+  |
|  | Domain Services: Vaults | Wallets | Policy Engine | Approval Matrix | Nonce/UTXO Manager     |  |
|  +---------------------------------------------------------------------------------------------+  |
|                                                  |                                                |
|  +-----------------------------------------------+---------------------------------------------+  |
|  | Data Layer: Prisma ORM -> MySQL 8 (coffer_db) [Tenants, Wallets, Intents, Ledgers, Outbox]  |  |
|  +---------------------------------------------------------------------------------------------+  |
+---------------------------------------------------------------------------------------------------+
             |                                                                 ^
  Signed Authorization Grant                                         State Sync / Confirms
             v                                                                 |
+-------------------------------------------------------------+ +-----------------------------------+
| coffer-signer-gateway                                       | | coffer-worker & indexer           |
| - Authorization Grant Verifier (Policy Sig, Expiry, Quorum) | | - Transaction State Machine       |
| - SignerProvider Interface & MPCIUM Client Bridge           | | - Outbox / Webhook Dispatcher     |
| - Key Reference Registry (Maps COFFER KeyID -> MPCIUM Key)  | | - EVM / BTC / SOL Indexer Daemons |
+-------------------------------------------------------------+ | - Reorg Reconciler -> indexer_db  |
             |                                                  +-----------------------------------+
             | (mTLS / P2P NATS Transport)                                     ^
             +--------------------+--------------------+                       |
             |                    |                    |                       |
             v                    v                    v                       |
   +--------------------+ +--------------------+ +--------------------+        |
   | MPCIUM Node 1      | | MPCIUM Node 2      | | MPCIUM Node 3      |        |
   | - Go Runtime       | | - Go Runtime       | | - Go Runtime       |        |
   | - bnb-chain/tss-lib| | - bnb-chain/tss-lib| | - bnb-chain/tss-lib|        |
   | - Badger KV Store  | | - Badger KV Store  | | - Badger KV Store  |        |
   | - secp256k1/Ed25519| | - secp256k1/Ed25519| | - secp256k1/Ed25519|        |
   +--------------------+ +--------------------+ +--------------------+        |
             \                    |                    /                       |
              +-------------------+-------------------+                        |
                                  | (Threshold Signature: r, s, v)             |
                                  v                                            |
                     +--------------------------+                              |
                     | Chain Adapters & RPC     |                              |
                     | - EVM (viem)             |                              |
                     | - Bitcoin (Core/PSBT)    |------------------------------+
                     | - Solana (@solana/web3)  |  (Broadcast Signed Tx)
                     +--------------------------+
```

---

### Resolution of Open Decisions (D-01 to D-13) — Blueprint v0.5

| ID | Decision Area | Selected Direction for COFFER v0.5 | Implementation Strategy |
|:---|:---|:---|:---|
| **D-01** | Fireblocks OpenAPI Source | Extract official OpenAPI 3.0.0 JSON/YAML from Fireblocks reference. Establish automated schema validator and DTO transformer test harness. | Strict schema enforcement, prevents contract drift in API facade. |
| **D-02** | Endpoint Scope | Implement the **P0 wave (83 routes)** in Phases 1–7. Defer P1 (Contracts/Smart Transfers - 91 routes) to Phase 6-7, and P2 (Exchange/Staking - 31 routes) to post-custody release. | Prevents scope bloat; secures core custody first. |
| **D-03** | Initial Network Sequence | 1. EVM Family (Sepolia/Mainnet, Polygon, Base, Arbitrum) <br>2. Bitcoin (Testnet4/Mainnet SegWit) <br>3. Solana (Devnet/Mainnet via Ed25519). | Maximizes coverage of 80%+ institutional assets while verifying secp256k1 before introducing Ed25519. |
| **D-04** | Cryptographic Candidate Selection | **MPCIUM + `bnb-chain/tss-lib`** as primary implementation candidate. Retain CGGMP21 and FROST as fallback research options. Review exact pinned commit, Kudelski audit scope, and licenses (Apache-2.0 / MIT). | Eliminates custom cryptographic math; accelerates time-to-market by 8+ weeks. |
| **D-05** | Production MPC Topology | 2-of-3 threshold topology across 3 independent cloud or infrastructure failure domains (e.g., Node 1: AWS, Node 2: GCP, Node 3: On-Premise) over TLS NATS. | Eliminates single points of compromise or systemic cloud provider outage. |
| **D-06** | Key Rotation & Resharing | Evaluate MPCIUM/`tss-lib` dynamic-group resharing in Phase 2. If tests or audit scope indicate instability, utilize **Automated Balance Sweep Migration** to a freshly generated MPC key reference. | Balances protocol resharing capabilities with deterministic migration guarantees. |
| **D-07** | Indexer Isolation | Implement custom lightweight EVM block/receipt observers using `viem` + Redis streams or SQLite/Postgres for `coffer_indexer_db`. Never share connections or storage with `coffer_db`. | Prevents heavy chain scanning queries from blocking real-time transaction processing. |
| **D-08** | Finality & Confirmation Rules | Configurable per network: Ethereum: 12 blocks (or `finalized` tag); Polygon: 64 blocks; Arbitrum/Base: 20 blocks; Bitcoin: 6 blocks; Solana: `finalized` commitment level. | Mitigates chain reorganizations (reorgs) and double-crediting risks. |
| **D-09** | Signing Authorization Grant | Ed25519-signed grant issued by the Policy Engine with a 30-second TTL. Contains: `tenant_id`, `wallet_id`, `intent_id`, `policy_version`, `chain_id`, `digest_hash`, `allowed_nodes`, `expiry`. Participant nodes reject signing if digest or grant fails validation. | Isolates compromised API nodes from commanding arbitrary signatures. |
| **D-10** | Contract Interaction Risk | For contract calls, mandate ABI-decoding of function selectors, calldata parameters, and recipient contracts. Display risk score in Admin UI. Deny unverified proxy writes unless explicitly allowlisted. | Prevents calldata obfuscation, blind signing, and unauthorized ERC-20 approvals. |
| **D-11** | AML / Travel Rule Strategy | Abstract AML/Travel Rule into a provider plugin interface (`IAmlProvider`, `ITravelRuleProvider`). Provide a local mock engine for development and standard REST webhooks for external compliance providers (e.g., Chainalysis, Notabene). | Zero software cost for base self-hosting; pluggable for regulated institutions. |
| **D-12** | Audit & Data Retention | Immutable append-only audit tables in MySQL with cryptographic hash chaining (SHA-256 of previous row). Binary logging enabled for point-in-time recovery. Key shares never logged or persisted in MySQL. | Audit trail tamper resistance; institutional compliance verification. |
| **D-13** | Wallet Derivation Strategy | Evaluate MPCIUM’s documented shared `chain_code` HD derivation capability. If cross-node derivation consistency fails adversarial tests, use discrete DKG ceremonies per primary vault account. | Eliminates cross-account key leakage risk and derivation desynchronization across nodes. |

---

### MPCIUM Integration Architecture & Signer Provider Boundary

#### 1. The `SignerProvider` Interface
COFFER abstracts all cryptographic operations behind a stable internal interface in `coffer-signer-gateway`:

```javascript
/**
 * @interface SignerProvider
 * Standard abstraction for threshold cryptographic backends (MPCIUM / Native / Mock)
 */
class SignerProvider {
  /**
   * Generates a new threshold key reference via DKG
   * @param {string} clusterId - Target cluster ID
   * @param {'secp256k1' | 'ed25519'} curve - Cryptographic curve
   * @param {number} threshold - Minimum required signers (e.g. 2)
   * @param {number} totalShares - Total nodes (e.g. 3)
   * @returns {Promise<{ keyReferenceId: string, publicKeyHex: string, chainCode?: string }>}
   */
  async createKey(clusterId, curve, threshold, totalShares) {}

  /**
   * Executes a threshold signing ceremony for an approved digest
   * @param {object} authGrant - Policy-signed authorization grant
   * @param {string} keyReferenceId - MPC key identifier
   * @param {string} digestHex - 32-byte hash to sign
   * @returns {Promise<{ r: string, s: string, v: number, rawSignatureHex: string }>}
   */
  async signDigest(authGrant, keyReferenceId, digestHex) {}

  /**
   * Performs dynamic group resharing without changing the public key (if supported)
   * @param {string} keyReferenceId
   * @param {string[]} oldNodeIds
   * @param {string[]} newNodeIds
   * @param {number} newThreshold
   * @returns {Promise<boolean>}
   */
  async reshareKey(keyReferenceId, oldNodeIds, newNodeIds, newThreshold) {}

  /**
   * Returns cluster health and participant connectivity status
   * @param {string} clusterId
   * @returns {Promise<{ status: 'HEALTHY' | 'DEGRADED' | 'UNAVAILABLE', quorumAvailable: boolean, activeNodes: string[] }>}
   */
  async getClusterHealth(clusterId) {}
}
```

#### 2. MPCIUM Adapter (`MpciumSignerAdapter`)
The adapter mediates between COFFER’s Express/Node.js runtime and the Go MPCIUM cluster:
- Communicates via MPCIUM’s official TypeScript client package or an internal REST/gRPC bridge.
- Translates COFFER `keyReferenceId` to MPCIUM session and key identifiers.
- Transmits the signed **Authorization Grant** along with the signing payload.
- Verifies that MPCIUM’s returned signature matches the expected public key before returning to the caller.

#### 3. Participant Node Topology
- **Node Runtime**: Native Go binary running the pinned MPCIUM daemon.
- **Coordination & Messaging**: NATS server configured with TLS and subject-level ACLs.
- **Key-Share Storage**: Badger KV embedded database on each node, encrypted at rest using AES-256 with keys managed via host KMS / age encryption.
- **Service Discovery**: Optional Consul agent monitoring process health and participant heartbeats.

---

### Core Data Models & Schema Design (Prisma / MySQL)

The authoritative persistence layer (`coffer_db`) is modeled in MySQL 8 using Prisma. All financial values are strictly represented as exact-precision strings (`Decimal(38, 0)` or `BigInt` base units) to prevent floating-point truncation.

```prisma
datasource db {
  provider = "mysql"
  url      = env("DATABASE_URL")
}

generator client {
  provider = "prisma-client-js"
}

// ----------------------------------------------------
// 1. IDENTITY & ACCESS MANAGEMENT
// ----------------------------------------------------

enum Role {
  OWNER
  ADMIN
  SIGNER
  OPERATOR
  AUDITOR
  VIEWER
}

model Tenant {
  id            String         @id @default(uuid())
  name          String         @unique
  status        String         @default("ACTIVE") // ACTIVE, SUSPENDED, FROZEN
  createdAt     DateTime       @default(now())
  updatedAt     DateTime       @updatedAt

  workspaces    Workspace[]
  users         User[]
  apiPrincipals ApiPrincipal[]
  vaultAccounts VaultAccount[]
  policies      Policy[]
  ledgerEntries LedgerEntry[]
  auditEvents   AuditEvent[]
  webhooks      WebhookEndpoint[]
}

model Workspace {
  id            String         @id @default(uuid())
  tenantId      String
  name          String
  status        String         @default("ACTIVE")
  createdAt     DateTime       @default(now())

  tenant        Tenant         @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  vaultAccounts VaultAccount[]
  apiPrincipals ApiPrincipal[]

  @@unique([tenantId, name])
}

model User {
  id            String         @id @default(uuid())
  tenantId      String
  email         String         @unique
  passwordHash  String
  role          Role           @default(OPERATOR)
  mfaSecret     String?
  mfaEnabled    Boolean        @default(false)
  status        String         @default("ACTIVE")
  createdAt     DateTime       @default(now())

  tenant        Tenant         @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  approvals     TransactionApproval[]
}

model ApiPrincipal {
  id            String         @id @default(uuid())
  tenantId      String
  workspaceId   String?
  name          String
  apiKey        String         @unique // Fireblocks API Key ID
  publicKeyPem  String         @db.Text // RSA/ECDSA public key for JWT verification
  role          Role           @default(OPERATOR)
  ipAllowlist   Json?          // Array of CIDR strings
  status        String         @default("ACTIVE")
  createdAt     DateTime       @default(now())
  revokedAt     DateTime?

  tenant        Tenant         @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  workspace     Workspace?     @relation(fields: [workspaceId], references: [id], onDelete: SetNull)
  intents       TransactionIntent[]
}

// ----------------------------------------------------
// 2. VAULT, WALLET & ASSET ENTITIES
// ----------------------------------------------------

enum VaultType {
  TREASURY
  CLIENT
  OPERATIONAL
  FEE_STATION
  CONTRACT_INTERACTION
}

model VaultAccount {
  id            String         @id @default(uuid())
  tenantId      String
  workspaceId   String
  name          String
  vaultType     VaultType      @default(CLIENT)
  autoFuel      Boolean        @default(false)
  hidden        Boolean        @default(false)
  customerRefId String?
  createdAt     DateTime       @default(now())
  updatedAt     DateTime       @updatedAt

  tenant        Tenant         @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  workspace     Workspace      @relation(fields: [workspaceId], references: [id], onDelete: Cascade)
  wallets       Wallet[]
  intents       TransactionIntent[]

  @@unique([workspaceId, name])
  @@index([customerRefId])
}

model Wallet {
  id               String         @id @default(uuid())
  vaultAccountId   String
  assetId          String         // e.g. "ETH", "USDT_POLYGON", "BTC"
  chainKey         String         // e.g. "ETH_SEPOLIA", "POLYGON_MAINNET"
  keyReferenceId   String         // Reference to MPC cluster key
  status           String         @default("ACTIVE")
  createdAt        DateTime       @default(now())

  vaultAccount     VaultAccount   @relation(fields: [vaultAccountId], references: [id], onDelete: Cascade)
  keyReference     KeyReference   @relation(fields: [keyReferenceId], references: [id])
  addresses        WalletAddress[]
  balances         WalletBalance?
  intentsFrom      TransactionIntent[] @relation("SourceWallet")

  @@unique([vaultAccountId, assetId])
}

model WalletAddress {
  id             String         @id @default(uuid())
  walletId       String
  address        String         // Blockchain public address
  derivationPath String?        // BIP-44 path if HD derived
  addressIndex   Int            @default(0)
  changeType     Int            @default(0) // 0: External, 1: Internal/Change
  customerRefId  String?
  createdAt      DateTime       @default(now())

  wallet         Wallet         @relation(fields: [walletId], references: [id], onDelete: Cascade)

  @@unique([walletId, address])
  @@index([address])
}

model WalletBalance {
  id            String         @id @default(uuid())
  walletId      String         @unique
  total         String         @default("0") // Base units as integer string
  available     String         @default("0")
  pending       String         @default("0")
  locked        String         @default("0")
  lastBlockNum  BigInt         @default(0)
  updatedAt     DateTime       @updatedAt

  wallet        Wallet         @relation(fields: [walletId], references: [id], onDelete: Cascade)
}

// ----------------------------------------------------
// 3. MPC CLUSTER & KEY METADATA (MPCIUM Mapping)
// ----------------------------------------------------

enum CurveType {
  SECP256K1
  ED25519
}

model KeyReference {
  id            String         @id @default(uuid())
  publicKey     String         @unique // Hex encoded uncompressed public key
  curve         CurveType      @default(SECP256K1)
  threshold     Int            @default(2)
  totalShares   Int            @default(3)
  clusterId     String         // MPCIUM cluster identifier
  mpciumKeyId   String?        // Native key identifier in MPCIUM
  chainCodeHex  String?        // Shared chain code if HD derivation is enabled
  status        String         @default("ACTIVE") // ACTIVE, MIGRATING, RETIRED
  createdAt     DateTime       @default(now())

  wallets       Wallet[]
  operations    KeyOperation[]
}

model KeyOperation {
  id                 String       @id @default(uuid())
  keyReferenceId     String
  type               String       // DKG, SIGNING, RESHARING, MIGRATION
  status             String       // INITIATED, SUCCESS, FAILED
  participatingNodes Json         // Array of node IDs
  startedAt          DateTime     @default(now())
  completedAt        DateTime?
  errorMessage       String?      @db.Text

  keyReference       KeyReference @relation(fields: [keyReferenceId], references: [id], onDelete: Cascade)
}

// ----------------------------------------------------
// 4. TRANSACTION ENGINE & LIFECYCLE
// ----------------------------------------------------

enum TxStatus {
  CREATED
  PENDING_APPROVAL
  QUEUED
  SIGNING
  SIGNED
  BROADCASTING
  SUBMITTED
  CONFIRMING
  COMPLETED
  REJECTED
  FAILED
  CANCELLED
  BLOCKED
}

model TransactionIntent {
  id                  String         @id @default(uuid())
  tenantId            String
  vaultAccountId      String
  sourceWalletId      String
  externalTxId        String?
  idempotencyKey      String?
  apiPrincipalId      String?

  assetId             String
  chainKey            String
  destinationAddress  String
  amount              String         // Base integer units
  feeLimit            String?        // Max fee willing to pay
  priority            String         @default("MEDIUM") // LOW, MEDIUM, HIGH

  status              TxStatus       @default(CREATED)
  policyVersionId     String?
  signingDigest       String?        // Exact 32-byte hash signed by MPC
  txHash              String?        // On-chain broadcast hash
  rawTxSigned         String?        @db.LongText
  blockNumber         BigInt?
  confirmations       Int            @default(0)
  failureReason       String?        @db.Text

  createdAt           DateTime       @default(now())
  updatedAt           DateTime       @updatedAt

  vaultAccount        VaultAccount   @relation(fields: [vaultAccountId], references: [id])
  sourceWallet        Wallet         @relation("SourceWallet", fields: [sourceWalletId], references: [id])
  apiPrincipal        ApiPrincipal?  @relation(fields: [apiPrincipalId], references: [id])
  policyVersion       PolicyVersion? @relation(fields: [policyVersionId], references: [id])
  approvals           TransactionApproval[]
  attempts            TransactionAttempt[]

  @@unique([tenantId, externalTxId])
  @@index([status])
  @@index([txHash])
  @@index([idempotencyKey])
}

model TransactionApproval {
  id            String            @id @default(uuid())
  intentId      String
  userId        String
  decision      String            // APPROVED, REJECTED
  digestBound   String            // Exact digest approved
  comment       String?
  createdAt     DateTime          @default(now())

  intent        TransactionIntent @relation(fields: [intentId], references: [id], onDelete: Cascade)
  user          User              @relation(fields: [userId], references: [id])

  @@unique([intentId, userId])
}

model TransactionAttempt {
  id                   String            @id @default(uuid())
  intentId             String
  attemptIndex         Int               @default(1)
  nonce                BigInt?
  gasPrice             String?
  maxFeePerGas         String?
  maxPriorityFeePerGas String?
  txHash               String?
  status               String            // BROADCASTED, REPLACED, CONFIRMED, DROPPED
  createdAt            DateTime          @default(now())

  intent               TransactionIntent @relation(fields: [intentId], references: [id], onDelete: Cascade)

  @@index([txHash])
}

// ----------------------------------------------------
// 5. TRANSACTION AUTHORIZATION POLICY (TAP)
// ----------------------------------------------------

model Policy {
  id            String         @id @default(uuid())
  tenantId      String
  name          String
  status        String         @default("ACTIVE") // ACTIVE, DRAFT, ARCHIVED
  createdAt     DateTime       @default(now())
  updatedAt     DateTime       @updatedAt

  tenant        Tenant         @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  versions      PolicyVersion[]
}

model PolicyVersion {
  id            String         @id @default(uuid())
  policyId      String
  versionNumber Int
  rulesJson     Json           // Structured rule array: allowlists, limits, approvals
  publishedAt   DateTime       @default(now())

  policy        Policy         @relation(fields: [policyId], references: [id], onDelete: Cascade)
  intents       TransactionIntent[]

  @@unique([policyId, versionNumber])
}

// ----------------------------------------------------
// 6. DOUBLE-ENTRY LEDGER & AUDITING
// ----------------------------------------------------

enum LedgerAccountType {
  VAULT_SETTLEMENT
  CUSTOMER_LIABILITY
  NETWORK_FEE_EXPENSE
  TRANSIT_CLEARING
}

model LedgerEntry {
  id            String            @id @default(uuid())
  tenantId      String
  intentId      String?
  accountType   LedgerAccountType
  assetId       String
  debitAmount   String            @default("0")
  creditAmount  String            @default("0")
  referenceNote String
  createdAt     DateTime          @default(now())

  tenant        Tenant            @relation(fields: [tenantId], references: [id], onDelete: Cascade)

  @@index([tenantId, assetId])
  @@index([intentId])
}

model AuditEvent {
  id            String         @id @default(uuid())
  tenantId      String
  actorType     String         // USER, API_KEY, SYSTEM
  actorId       String
  action        String         // e.g. "VAULT_CREATE", "POLICY_PUBLISH", "TX_APPROVE"
  resourceType  String
  resourceId    String
  details       Json
  ipAddress     String?
  previousHash  String         // Cryptographic hash chain link
  currentHash   String         // SHA-256(previousHash + rowPayload)
  createdAt     DateTime       @default(now())

  tenant        Tenant         @relation(fields: [tenantId], references: [id], onDelete: Cascade)

  @@index([tenantId, resourceType, resourceId])
}

// ----------------------------------------------------
// 7. TRANSACTIONAL OUTBOX & WEBHOOKS
// ----------------------------------------------------

model OutboxEvent {
  id            String         @id @default(uuid())
  tenantId      String
  eventType     String         // e.g. "TRANSACTION_STATUS_UPDATED", "VAULT_CREATED"
  payload       Json
  published     Boolean        @default(false)
  retryCount    Int            @default(0)
  nextAttemptAt DateTime       @default(now())
  createdAt     DateTime       @default(now())

  @@index([published, nextAttemptAt])
}

model WebhookEndpoint {
  id            String            @id @default(uuid())
  tenantId      String
  url           String
  secret        String            // Shared secret for HMAC-SHA256 signature
  enabled       Boolean           @default(true)
  eventFilters  Json              // Array of subscribed event strings
  createdAt     DateTime          @default(now())

  tenant        Tenant            @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  deliveries    WebhookDelivery[]
}

model WebhookDelivery {
  id            String          @id @default(uuid())
  endpointId    String
  eventId       String
  statusCode    Int?
  responseBody  String?         @db.Text
  success       Boolean         @default(false)
  attemptNumber Int             @default(1)
  deliveredAt   DateTime        @default(now())

  endpoint      WebhookEndpoint @relation(fields: [endpointId], references: [id], onDelete: Cascade)

  @@index([endpointId, success])
}

model IdempotencyRecord {
  id             String         @id @default(uuid())
  tenantId       String
  idempotencyKey String
  requestHash    String         // SHA-256 of request path + body
  statusCode     Int
  responseJson   Json
  createdAt      DateTime       @default(now())
  expiresAt      DateTime

  @@unique([tenantId, idempotencyKey])
  @@index([expiresAt])
}
```

---

### Complete Phase-by-Phase Implementation Roadmap (v0.5)

```
+----------------------------------------------------------------------------------------------------+
|                                    COFFER IMPLEMENTATION TIMELINE (v0.5)                           |
+----------------------------------------------------------------------------------------------------+
 Phase 0: MPCIUM & tss-lib Evaluation & Threat Model Lock    [Weeks 1 - 3]   ====
 Phase 1: Core Platform Foundation & Identity Engine         [Weeks 4 - 7]       =====
 Phase 2: MPCIUM Cluster & SignerProvider Integration        [Weeks 8 - 12]           ======
 Phase 3: Core EVM Custody & Blockchain Adapter              [Weeks 13 - 17]                ======
 Phase 4: Bitcoin Custody Engine (ECDSA / SegWit / PSBT)     [Weeks 18 - 21]                      =====
 Phase 5: Solana Custody Engine (EdDSA Ed25519 via MPCIUM)   [Weeks 22 - 26]                           ======
 Phase 6: Contract Interaction, Decoding & Risk Engine       [Weeks 27 - 29]                                 ====
 Phase 7: Fireblocks P0 Facade Conformance Testing           [Weeks 30 - 33]                                     =====
 Phase 8: Multi-Host Hardening, Resharing Drills & Audit     [Weeks 34 - 38]                                          ======
+----------------------------------------------------------------------------------------------------+
```

#### Phase 0: MPCIUM & `tss-lib` Evaluation & Threat Model Lock (Weeks 1–3)
- **Objectives**: Clone, build, and test MPCIUM public repository from source; evaluate `bnb-chain/tss-lib` integration; verify licenses (Apache-2.0 / MIT) and Kudelski audit scope; establish threat model.
- **Tasks**:
  1. Clone public MPCIUM repository (`https://github.com/fystack/mpcium`) at pinned commit.
  2. Setup local 3-node test cluster using native Go binaries with NATS and Badger KV.
  3. Execute 2-of-3 DKG for secp256k1; independently verify uncompressed public key and address generation.
  4. Execute 2-of-3 threshold signing over an EIP-1559 digest; verify $(r, s, v)$ recovery against derived address.
  5. Audit dependency graph (`go.mod`), confirm zero restrictive licenses, and generate SBOM.
  6. Document Threat Model & Key Compromise Playbook specifically for MPCIUM node topology.
- **Exit Gate**: Verified local DKG and ECDSA threshold signing; 100% permissive open-source licenses confirmed.

#### Phase 1: Core Platform Foundation & Identity Engine (Weeks 4–7)
- **Objectives**: Deliver core Express.js application, database migrations, Fireblocks authentication, multi-tenancy, and audit logging.
- **Tasks**:
  1. Scaffold modular Express.js monolith (`packages/coffer-api`, `packages/coffer-worker`).
  2. Apply Prisma schema (`coffer_db`) on MySQL 8.
  3. Implement Fireblocks API Key + Signed JWT authentication middleware (`src/middleware/fireblocksAuth.js`).
  4. Implement RBAC and IP allowlist enforcement.
  5. Build hash-chained Audit Event logging engine (`AuditEvent`).
  6. Implement Transactional Outbox worker with exponential backoff and HMAC-SHA256 signed webhook delivery.
  7. Implement Idempotency Middleware.
- **Exit Gate**: 100% pass rate on unit/integration tests for tenant isolation, RBAC permissions, replay attacks, and outbox delivery.

#### Phase 2: MPCIUM Cluster & `SignerProvider` Integration (Weeks 8–12)
- **Objectives**: Build `coffer-signer-gateway` and integrate the `MpciumSignerAdapter`.
- **Tasks**:
  1. Define `SignerProvider` interface in `packages/coffer-signer-gateway`.
  2. Implement `MpciumSignerAdapter` communicating with MPCIUM client.
  3. Implement Policy Authorization Grant verifier:
     - Policy Engine signs grant using Ed25519.
     - Gateway validates grant signature, digest matching, allowed participant quorum, and expiration TTL before calling MPCIUM.
  4. Implement `MockSignerAdapter` for rapid CI testing without live MPC nodes.
  5. Test dynamic group resharing in MPCIUM (`tss-lib` resharing); test node dropout and recovery.
- **Exit Gate**: End-to-end signing ceremony executed through `coffer-signer-gateway` to 3-node MPCIUM cluster with simulated network latency (100ms); invalid grant rejects execution before MPC engagement.

#### Phase 3: Core EVM Custody & Blockchain Adapter (Weeks 13–17)
- **Objectives**: Deliver end-to-end custody workflows for EVM networks (Ethereum, Polygon, BSC, Base, Arbitrum).
- **Tasks**:
  1. Build EVM Blockchain Adapter using `viem`:
     - Public address derivation from secp256k1 public key.
     - EIP-1559 and legacy transaction serialization.
     - Nonce reservation manager with atomic database locking to prevent sequence collisions.
     - Dynamic fee estimator with max fee ceiling policies.
     - Signed transaction broadcaster with multi-RPC fallback.
  2. Implement Policy Engine (TAP):
     - Daily volume limits, destination address allowlisting, and velocity rules.
     - Dual-control $N$-of-$M$ approval gating.
  3. Build isolated EVM Indexer service (`coffer-indexer-evm`):
     - WebSocket subscription + block poller for observed addresses.
     - ERC-20 transfer event decoder (`Transfer(address,address,uint256)`).
     - Confirmation tracking and reorg detector with block rollback compensation entries.
  4. Implement Vault Asset balance synchronization and spendable balance calculators.
- **Exit Gate**: Successful end-to-end flow on Sepolia testnet: Address generation -> Deposit observation -> TAP approval -> MPC signing via MPCIUM -> On-chain broadcast -> 12-block confirmation -> Webhook delivery.

#### Phase 4: Bitcoin Custody Engine (ECDSA / SegWit / PSBT) (Weeks 18–21)
- **Objectives**: Implement Bitcoin custody support using Native SegWit (P2WPKH) and Partially Signed Bitcoin Transactions (PSBT).
- **Tasks**:
  1. Build Bitcoin Adapter using `bitcoinjs-lib` / Bitcoin Core RPC:
     - P2WPKH (Bech32) address derivation from secp256k1 public key.
     - UTXO coin selection algorithm (Branch and Bound / Knapsack) with dust output protection.
     - Change address derivation and UTXO reservation lock.
     - PSBT builder generating individual input sighashes (`SIGHASH_ALL`).
  2. Extend `MpciumSignerAdapter` to orchestrate multi-input threshold signing for PSBTs.
  3. Finalize and extract raw transaction; broadcast via Bitcoin Core RPC.
  4. Build Bitcoin Block Observer tracking transaction inclusion depth (6 confirmations).
- **Exit Gate**: Successful P2WPKH transfer on Bitcoin Testnet4 with multi-input UTXO selection, change output derivation, and threshold ECDSA signatures.

#### Phase 5: Solana Custody Engine (EdDSA Ed25519 via MPCIUM) (Weeks 22–26)
- **Objectives**: Implement Solana custody utilizing MPCIUM’s EdDSA Ed25519 capability via `tss-lib` (with FROST as research fallback).
- **Tasks**:
  1. Evaluate and verify MPCIUM’s EdDSA DKG and signing protocols for Ed25519 curve.
  2. Build Solana Adapter using `@solana/web3.js`:
     - Base58 public key and address validation.
     - Recent blockhash fetching and lifetime tracking (150 blocks / ~60 seconds).
     - Transaction message compilation and exact serialized message signing.
     - Native SOL and SPL Token transfer instruction builders.
  3. Build Solana Observer monitoring `confirmed` and `finalized` commitment statuses.
- **Exit Gate**: Complete SOL and SPL token transfer on Solana Devnet; valid threshold Ed25519 signature verified on-chain.

#### Phase 6: Contract Interaction, ABI Decoding & Advisory Risk Engine (Weeks 27–29)
- **Objectives**: Enable secure, policy-controlled smart contract interactions without deploying smart contract wallets.
- **Tasks**:
  1. Build Contract Registry table and metadata store (storing verified ABIs and standard classification: ERC-20, ERC-721, ERC-1155).
  2. Implement Calldata Decoder:
     - Dissects 4-byte function selector and parameters.
     - Maps approved function rules (e.g. `approve(address,uint256)` limit rules).
  3. Implement Simulation Engine:
     - Integrates with local test fork (Anvil) or public RPC simulation (`eth_call` / Tenderly API).
     - Detects token balance deltas, asset transfers, and approval changes.
  4. Build Risk Analyzer:
     - Flags unverified target contracts, unlimited token approvals (`type(uint256).max`), and blacklisted destination addresses.
- **Exit Gate**: Attempted contract interaction correctly decodes calldata, displays human-readable parameters in Admin UI, and enforces policy limits on ERC-20 `approve`.

#### Phase 7: Fireblocks P0 Facade Conformance Testing (Weeks 30–33)
- **Objectives**: Complete implementation of the 83 P0 routes and achieve behavioral parity with Fireblocks SDKs.
- **Tasks**:
  1. Implement complete P0 route catalogue:
     - Vault Accounts (6 routes), Vault Wallets (8 routes), Balances (5 routes).
     - Transactions Management (13 routes: create, list, get, cancel, drop, freeze, unfreeze).
     - Fee Management (2 routes), Gas Station (5 routes).
     - External & Internal Wallets (16 routes).
     - Users & API Keys (12 routes).
     - TAP Policy (5 routes), Audits (2 routes), Supported Assets (2 routes).
     - Payouts (3 routes), Webhooks (2 routes).
  2. Implement Fireblocks Error Envelope standard (`{ message, code, subCode }`).
  3. Execute automated contract test suite using Prism mock server and golden JSON fixtures.
  4. Execute official Fireblocks SDK smoke tests (JavaScript/TypeScript SDK & Python SDK) targeting `coffer-api` directly.
- **Exit Gate**: 100% of P0 routes pass schema, authentication, idempotency, and official SDK contract tests.

#### Phase 8: Production Hardening, Multi-Host Deployment, Drills & Security Audit (Weeks 34–38)
- **Objectives**: Validate high availability, deploy distributed MPC clusters, conduct disaster recovery drills, and complete independent cryptographic/application security audits.
- **Tasks**:
  1. Provision distributed production topology:
     - 3 MPCIUM nodes deployed across 3 distinct cloud providers / availability zones over TLS NATS.
     - MySQL 8 High Availability cluster with automated binary log backups and replica failover.
     - Strict egress/ingress firewalling (no public IPs on MPC or DB instances).
  2. Execute Disaster Recovery Drills:
     - Node Loss Scenario: Simulate sudden destruction of Node 1; verify 2-of-3 signing continues with Nodes 2 & 3.
     - Node Recovery Scenario: Execute cold Badger KV backup restoration on a newly provisioned instance.
     - Key Resharing Scenario: Execute dynamic group resharing and verify new node share participation.
  3. Perform Third-Party Application & Cryptographic Penetration Testing.
  4. Remediate all Critical, High, and Medium audit findings.
- **Exit Gate**: Formal sign-off on production readiness checklist; all disaster recovery runbooks validated; zero open High/Critical vulnerabilities.

---

### Priority P0 Endpoint Catalog & Implementation Inventory

The following 83 routes represent the core custody foundation that must be implemented and tested during Phases 1–7:

```
Category                     Count  Routes & Purpose
---------------------------------------------------------------------------------------------------
Vault Accounts                 6    POST/GET /vault/accounts, /accounts_paged, /{id}, rename, hide, unhide
Vault Wallets                  8    List asset wallets, activate, create asset, get addresses, public_key_info
Balances                       5    Get balance, refresh balance, UTXO inputs, vault aggregate balances
Transactions Management       13    Create, list, get by ID/extId, cancel, drop, freeze, unfreeze, validate, rescan
Fee Management                 2    Estimate fee, get network fee estimate
Gas Station                    5    Auto-fuel configuration, get/update station rules per asset
External Wallets               8    Create, list, get, delete, customerRefId, add/delete asset
Internal Wallets               8    Create, list, get, delete, customerRefId, add/delete asset
Users Management               9    User groups CRUD, users list, management users CRUD, device reset
API Keys Management            3    API users list, create API user, IP allowlist inspection
Workspace Settings             2    OTA configuration, workspace status check
TAP (Policy Engine)            5    Get active policy, draft CRUD, publish policy
Audit Log                      2    Audits list, management audit logs
Supported Assets               2    Get supported assets, register custom asset
Payouts                        3    Create payout, execute payout actions, get payout status
Webhooks                       2    Resend webhooks, resend by transaction ID
---------------------------------------------------------------------------------------------------
TOTAL P0 ROUTES:              83
```

---

### Verification, Testing & Disaster Recovery Runbooks

#### Test Automation Matrix
| Test Type | Target Scope | Tooling / Framework | Gate Criteria |
|:---|:---|:---|:---|
| **Unit** | Amount math, address derivation, policy rules, DTO mapping | Vitest / Jest | 100% pass, $>90\%$ code coverage on domain core |
| **Cryptographic** | MPCIUM DKG vectors, threshold signature verification, resharing | MPCIUM Go test harness & `tss-lib` tests | Zero private key leakage, all edge vectors pass |
| **Contract / API**| Fireblocks route paths, schema validation, error formats | Supertest, Prism, OpenAPI Schema Validator | 100% compliance with reference OpenAPI 3.0 |
| **End-to-End** | Deposit -> TAP Approval -> Signing -> Broadcast -> Confirm | Playwright / Node.js test runner against Testnet | Zero dropped transactions, accurate balance ledger |
| **Chaos / Fault** | Dropped MPCIUM node, NATS partition, RPC provider timeout | Docker Compose fault injection, Toxiproxy | Automatic recovery without state corruption |

#### Node Loss & Recovery Runbook (MPCIUM Cluster)
```bash
# -------------------------------------------------------------------------------
# RUNBOOK: MPCIUM Node 3 Loss & Recovery (2-of-3 Quorum)
# -------------------------------------------------------------------------------

# Step 1: Verify Quorum Health (Nodes 1 & 2 remain active)
coffer-admin-cli mpc status --cluster-id=cluster-prod-01
# Expected output: Node 1: OK, Node 2: OK, Node 3: UNREACHABLE. Quorum: AVAILABLE (2/3)

# Step 2: Provision Fresh Target Instance
# Deploy new host, install MPCIUM binary, configure NATS TLS certs and IP allowlists.

# Step 3: Restore Node 3 Encrypted Badger KV Keystore from Cold Backup
coffer-admin-cli backup restore \
  --backup-file=/secure/backup/node-3-badger.enc \
  --target-dir=/var/lib/mpcium/data \
  --age-key=/etc/coffer/keys/node-3.age

# Step 4: Reconnect Node 3 to NATS Mesh
systemctl start mpcium-node-3

# Step 5: Execute Testnet Threshold Signing Verification
coffer-admin-cli mpc test-ceremony --cluster-id=cluster-prod-01 --curve=secp256k1
# Expected output: Keygen/Sign test: SUCCESS. Quorum: HEALTHY (3/3)
```

---

### Summary Checklist for Implementation Kickoff

- [x] **Blueprint v0.5 Scope Locked**: Option A with MPCIUM reuse, EOA-only wallets, $0 software licenses.
- [x] **SignerProvider Architecture Defined**: Strict boundary isolating COFFER policy engine from MPCIUM nodes.
- [x] **Database Schema Modeled**: Prisma multi-tenant, double-entry ledger, idempotency, and audit trails.
- [x] **Fireblocks Facade Specified**: 83 P0 routes prioritized with complete JWT/API-key auth verification.
- [x] **8-Phase Roadmap Scheduled**: 38-week structured progression from MPCIUM evaluation to Production Audit.
- [x] **Disaster Recovery & Risk Controls Documented**: Detailed operational runbooks and threat mitigations.
