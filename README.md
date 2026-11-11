# COFFER: Institutional Digital Asset Custody Platform & Fireblocks Console Alternative

[![License: Apache 2.0](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](https://opensource.org/licenses/Apache-2.0)
[![Monorepo](https://img.shields.io/badge/Monorepo-Backend%20%2B%20Frontend-emerald.svg)](#monorepo-structure)
[![MPC Quorum](https://img.shields.io/badge/MPC-2--of--3%20Threshold-purple.svg)](#mpcium-cluster-integration)
[![Fireblocks API](https://img.shields.io/badge/API%20Compatibility-Fireblocks%20v2-amber.svg)](#fireblocks-api-facade)

**COFFER** is an independent, self-hosted institutional digital asset custody infrastructure and transaction control engine. Designed for institutions, exchanges, and financial applications seeking complete sovereign custody without recurring SaaS subscription fees.

COFFER provides a drop-in **Fireblocks Platform API v2 compatible facade** (83+ endpoints across 33 categories), institutional **Transaction Authorization Policy (TAP)** dual-control engine, multi-chain adapters (EVM, Bitcoin, Solana), and a **dark-mode institutional web console**.

---

## Architecture Diagram

```
                               ┌─────────────────────────────────────────┐
                               │           COFFER Console UI             │
                               │        (React 18 + Vite + Tailwind)     │
                               └────────────────────┬────────────────────┘
                                                    │ HTTP / WebSocket
                                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│                        COFFER Backend Server                           │
│ ┌───────────────────────────┐          ┌─────────────────────────────┐ │
│ │  Fireblocks API Facade    │          │    Institutional APIs       │ │
│ │  (v1/*, Auth & Idempotent)│          │  (/api/console/dashboard,..)│ │
│ └─────────────┬─────────────┘          └──────────────┬──────────────┘ │
│               └───────────────────┬───────────────────┘                │
│                                   ▼                                    │
│                     ┌───────────────────────────┐                      │
│                     │  TAP Policy Engine        │                      │
│                     │  Dual-Control Quorum      │                      │
│                     └─────────────┬─────────────┘                      │
│                                   │ Ed25519 Signed Grant               │
│                                   ▼                                    │
│ ┌────────────────────────────────────────────────────────────────────┐ │
│ │              External MPCIUM Cluster Client (2-of-3)               │ │
│ │   [Node 1 - AWS]        [Node 2 - GCP]        [Node 3 - On-Prem]   │ │
│ └─────────────────────────────────┬──────────────────────────────────┘ │
│                                   │ Threshold Signature (r, s, v)      │
│                                   ▼                                    │
│ ┌────────────────────────────────────────────────────────────────────┐ │
│ │       Chain Adapters (EVM, Bitcoin P2WPKH, Solana Ed25519)         │ │
│ │       Cryptographic Pre-Broadcast Address Recovery Verification    │ │
│ └─────────────────────────────────┬──────────────────────────────────┘ │
│                                   │ Raw Broadcast                      │
│                                   ▼                                    │
│ ┌────────────────────────────────────────────────────────────────────┐ │
│ │       Blockchain RPCs (Ethereum, Polygon, Base, Bitcoin, Solana)   │ │
│ └────────────────────────────────────────────────────────────────────┘ │
│                                                                        │
│ ┌──────────────────────┐  ┌──────────────────────┐  ┌────────────────┐ │
│ │ MySQL 8 (Core DB)    │  │ MySQL 8 (Indexer DB) │  │ Redis 7 Caching│ │
│ │ Port 3308            │  │ Port 3307 (Isolated) │  │ Port 6379      │ │
│ └──────────────────────┘  └──────────────────────┘  └────────────────┘ │
└────────────────────────────────────────────────────────────────────────┘
```

---

## Monorepo Layout

COFFER is organized as a clean **two-application monorepo** with zero shared code packages:

```
Coffer/
├── backend/                 # Self-contained Node.js Custody Backend & API Server
│   ├── prisma/              # Multi-tenant schema and seeders
│   ├── src/                 # Config, Middlewares, Adapters, Worker, Routes
│   └── test/                # Test suite (Adapters, Grants, Facade, Idempotency)
├── frontend/                # Self-contained React 18 + Vite Institutional Console
│   ├── src/                 # Dashboard, Vaults, Transfers, Approvals, MPC Cluster
│   └── vite.config.js       # Vite server with backend API proxy
├── docs/                    # Architectural and cryptographic documentation
├── docker-compose.yml       # MySQL 8, Redis 7, and Indexer DB containers
├── package.json             # Root workspace runner
└── README.md
```

---

## Local Development with pnpm

### 1. Prerequisites
- **Node.js**: v20.0.0 or higher
- **pnpm**: v9+ / v11 (`corepack enable && corepack prepare pnpm@latest --activate`)
- **Docker**: For MySQL 8 and Redis instances (`pnpm docker:up`)

### 2. Infrastructure Startup
Launch the isolated database and caching containers:
```bash
pnpm docker:up
```
*Port allocations:*
- Core Database: `localhost:3308` (User: `coffer_user`, Pass: `coffer_secret_pass`, DB: `coffer_db`)
- Indexer Database: `localhost:3307` (User: `coffer_indexer`, Pass: `indexer_secret_pass`)
- Redis: `localhost:6379`

### 3. Database Initialization & Seeding
```bash
pnpm seed
```
Seeds the institutional tenant, workspace, cold & hot vaults, MPC key references, TAP dual-control policy, and sample transfers.

### 4. Run Automated Test Suite
```bash
pnpm test
```
Executes all unit and integration test suites:
- EVM, Bitcoin Bech32, and Solana Ed25519 Chain Adapters
- Policy Engine Ed25519 Authorization Grant Generator & Nonce Replay Prevention
- Fireblocks v2 API Facade & MySQL Idempotency Filter
- Outbox Webhook HMAC-SHA256 Dispatcher

### 5. Launch Development Servers
Start both backend and frontend applications concurrently:
```bash
# Terminal 1: Backend API Server (Port 3000)
pnpm dev:backend

# Terminal 2: Institutional Console UI (Port 5173)
pnpm dev:frontend
```
Open **[http://localhost:5173](http://localhost:5173)** to access the institutional custody console.

---

## Docker Production Deployment

Multi-stage Dockerfiles are provided for both services. When ready to containerize the entire stack:

```bash
# Build and run the entire stack (Databases + Backend + Frontend Nginx) in Docker:
docker compose --profile full up -d --build

# Stop all containers:
docker compose --profile full down
```
- `backend/Dockerfile`: Multi-stage Debian Slim container with OpenSSL and Prisma runtime.
- `frontend/Dockerfile`: Multi-stage Nginx Alpine container serving optimized Vite static bundles with reverse-proxy for `/api` and `/v1`.

---

## MPCIUM Integration Boundary Rule

COFFER enforces a strict architectural boundary regarding MPC:
1. **No Duplication of MPC Functions**: COFFER does **not** implement threshold math, round coordinators, or Paillier encryption.
2. **External Cluster Protocol**: MPC is delegated to the external **MPCIUM** cluster via REST endpoints (`/v1/mpc/keygen`, `/v1/mpc/sign`, `/v1/mpc/reshare`, `/health`).
3. **Cryptographic Authorization Grants**: MPCIUM nodes only accept signing jobs accompanied by an Ed25519 Authorization Grant binding the target key ID, transaction digest, and one-time nonce.
4. **Pre-Broadcast Verification**: Before any signed transaction is submitted to blockchain RPCs, COFFER mathematically recovers the signer address from $(r, s, yParity)$ and ensures it matches the source vault address.

---

## Fireblocks API Facade

COFFER provides compatibility with the standard Fireblocks v2 API:
- **Authentication**: `X-API-Key` header with Bearer JWT signed with RSA/ECDSA public keys and SHA-256 `bodyHash` validation.
- **Idempotency**: MySQL-backed `Idempotency-Key` filter preventing duplicate transaction creation.
- **Route Surface**: Full coverage of P0 endpoints including Vaults, Asset Wallets, Transfers, Fees, Gas Station, TAP Policies, Users, and Webhooks.

---

## Institutional Console Features

- **Dashboard**: Total AUC ($ USD), 24h settlement volume, live MPCIUM node cluster cards, and recent transactions.
- **Vault Accounts**: Multi-asset vaults (ETH, BTC, SOL, USDT, USDC) with balance tracking, address copy, and on-demand MPC DKG wallet provisioning.
- **Transfers**: Transaction management with search, status filters (`QUEUED`, `PENDING_APPROVAL`, `SIGNING`, `SUBMITTED`, `COMPLETED`), and an "Initiate Transfer" modal.
- **TAP Approvals**: Quorum authorization inbox for multi-signatory review.
- **MPC Cluster**: Real-time topology of 3 MPC nodes (AWS, GCP, On-Prem), Badger KV storage status, and live DKG triggers.
- **Audit Logs**: Tamper-evident hash-chained audit trail.
- **Settings**: API Principals, IP allowlists, and webhook subscribers.

---

## License

Distributed under the Apache 2.0 License.

