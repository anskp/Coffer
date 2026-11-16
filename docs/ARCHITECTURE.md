# COFFER Digital Asset Custody Infrastructure: Architecture Specification

## 1. System Overview & Monorepo Structure

COFFER is an **API-first, self-hosted institutional digital asset custody infrastructure platform** and transaction governance engine. Designed for developers, crypto exchanges, fintech applications, and institutional treasury desks, it provides secure multi-chain MPC custody, transaction authorization policies (TAP), treasury management, and developer tools through a clean, self-hosted architecture.

COFFER is architected as a clean two-application monorepo without shared code packages:

```
Coffer/
├── docker-compose.yml       # MySQL 8 (port 3308), Redis 7 (port 6379), Indexer DB (port 3307)
├── package.json             # Root workspace coordinator (workspaces: ["backend", "frontend"])
├── .env                     # Centralized environment configuration
├── backend/                 # Self-contained Node.js/Express Custody Backend
│   ├── prisma/              # Prisma Multi-Tenant Schema & Database Seeder
│   │   ├── schema.prisma    # Identity, Vaults, Wallets, Policies, Audits, Outbox
│   │   └── seed.js          # Default Tenant, Workspace, Vaults, Wallets, Policies
│   ├── src/
│   │   ├── config/          # Environment variables, RPCs, MPC nodes
│   │   ├── middleware/      # Fireblocks Auth, Idempotency, Correlation, Errors
│   │   ├── dtos/            # Fireblocks v2 API Transformers & Mappings
│   │   ├── mpcium/          # MPCIUM REST Client & Ed25519 Authorization Grant Validator
│   │   ├── chain-adapters/  # EVM, Bitcoin, Solana Builders & Pre-Broadcast Verifiers
│   │   ├── policy/          # Transaction Authorization Policy (TAP) Quorum Engine
│   │   ├── worker/          # Background Tx State Machine & Webhook Outbox Dispatcher
│   │   ├── routes/
│   │   │   ├── fireblocks/  # Fireblocks Platform API Facade (P0 endpoints)
│   │   │   └── console/     # Institutional UI Console APIs
│   │   ├── app.js           # Express App assembly & middleware chain
│   │   ├── db.js            # Prisma Client singleton with BigInt JSON serialization
│   │   └── index.js         # HTTP Server entrypoint & background workers
│   └── test/                # Test suite (Adapters, Grants, Idempotency, Facade, Outbox)
├── frontend/                # Self-contained React + Vite + Tailwind CSS Console
│   ├── src/
│   │   ├── components/      # Sidebar, Header, Modals, Status Badges
│   │   ├── pages/           # Dashboard, Vaults, Transfers, Approvals, MPC Cluster, Audits, Settings
│   │   ├── services/        # Console REST API Client
│   │   ├── App.jsx          # Top-level console application
│   │   ├── main.jsx         # React DOM mount point
│   │   └── index.css        # Tailwind styles & dark mode definitions
│   ├── vite.config.js       # Vite configuration with automatic backend API proxy
│   └── package.json         # Frontend dependencies & scripts
└── docs/                    # Architecture, API, MPCIUM, and Security Specifications
```

---

## 2. Cryptographic Service Boundaries

```
┌────────────────────────────────────────────────────────┐
│                   COFFER Core API                      │
│     (Workspaces, Vaults, Wallets, TAP Policy Engine)   │
└──────────────────────────┬─────────────────────────────┘
                           │ 1. Evaluates Policy & Quorum
                           ▼
┌────────────────────────────────────────────────────────┐
│           COFFER Signer Gateway / Grant Engine         │
│     (Signs Ed25519 Grant binding Digest, Key, Nonce)   │
└──────────────────────────┬─────────────────────────────┘
                           │ 2. Issues Authorization Grant Token
                           ▼
┌────────────────────────────────────────────────────────┐
│            External MPCIUM Cluster (2-of-3)            │
│   Node 1 (AWS)      Node 2 (GCP)     Node 3 (On-Prem)  │
│   (Zero Key Reconstruction • Badger KV v4 Shares)     │
└──────────────────────────┬─────────────────────────────┘
                           │ 3. Returns Threshold Signature (r, s, v)
                           ▼
┌────────────────────────────────────────────────────────┐
│             COFFER Chain Adapters & Worker             │
│    (Pre-Broadcast Address Recovery & RPC Submission)   │
└────────────────────────────────────────────────────────┘
```

### The Boundary Rule: No Duplication of MPC Functions
- **MPCIUM Owns**: Distributed Key Generation (DKG), threshold math (FROST / GG20 / CMP), zero-knowledge proofs, Paillier encryption, Badger KV share persistence, and P2P mTLS communication.
- **COFFER Owns**: Custody domain models, tenancy, Fireblocks API compatibility, TAP dual-control approval policies, Ed25519 Authorization Grant generation, pre-broadcast signature verification, blockchain RPC broadcast, and outbox webhooks.
- COFFER never coordinates P2P rounds or executes threshold math; it communicates exclusively via MPCIUM's authenticated REST endpoints.

---

## 3. High Availability & Data Isolation
1. **Core Database (MySQL 8 - Port 3308)**: Stores tenants, vaults, wallets, policies, transactions, and audit records.
2. **Blockchain Indexer Database (Port 3307)**: Strictly isolated from Core DB. Blockchain blocks and unconfirmed reorg data cannot contaminate settled custody balances.
3. **Redis (Port 6379)**: Caches authorization nonces, rate limits, and task coordination.

---

## 4. Developer Platform & Application Domain Model

To provide a developer-first custody experience, COFFER introduces first-class **Developer Applications**:

```
Tenant / Organization
  ├── Developer Applications (Sandbox & Production)
  │     ├── Scoped API Credentials (`coff_live_...`, `coff_test_...`)
  │     ├── Granular Scope Permissions (`wallets:read`, `transfers:create`, etc.)
  │     ├── Application Webhook Subscriptions
  │     └── Rate Limit Policies
  ├── Vault Accounts & Wallets
  └── Institutional TAP Policies & Approval Quorums
```

## 5. Master Roadmap & Capability Registry

Refer to [`docs/COFFER_DEVELOPER_PLATFORM_MASTER_PLAN.md`](file:///c:/Users/anask/Desktop/Coffer/docs/COFFER_DEVELOPER_PLATFORM_MASTER_PLAN.md) for the complete 6-pillar product specifications, TypeScript SDK design, Developer Portal UI layout, and the Phase 1–7 engineering roadmap.


