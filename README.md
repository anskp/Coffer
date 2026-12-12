# COFFER: Sovereign Institutional Digital Asset Custody Platform

[![License: Apache 2.0](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](https://opensource.org/licenses/Apache-2.0)
[![Docker](https://img.shields.io/badge/Docker-Universal%20All--in--One-blue.svg)](#docker-deployment--universal-all-in-one-container)
[![MPC Quorum](https://img.shields.io/badge/MPC-2--of--3%20Threshold%20Quorum-purple.svg)](#mpcium-cluster-integration)
[![Fireblocks API](https://img.shields.io/badge/API%20Compatibility-Fireblocks%20v2%20Facade-amber.svg)](#fireblocks-v2-api-facade)
[![Multi-Chain](https://img.shields.io/badge/Chains-EVM%20%7C%20BTC%20%7C%20SOL%20%7C%20TRX-emerald.svg)](#multi-chain-architecture)

**COFFER** is an enterprise-grade, self-hosted institutional digital asset custody infrastructure and transaction control plane. Engineered for institutional asset managers, hedge funds, and fintechs requiring sovereign key isolation without recurring SaaS subscription fees.

COFFER delivers an out-of-the-box **Fireblocks Platform API v2 facade** (83+ endpoints across 33 categories), institutional **Transaction Authorization Policy (TAP)** dual-control engine, native multi-chain adapters (EVM, Bitcoin SegWit, Solana, TRON), an interactive **Developer Documentation Portal (`/docs`)**, and a sleek **dark-mode institutional web console**.

---

## Dashboard & Console Preview

| | |
| :---: | :---: |
| ![Dashboard Overview](ref/Screenshot%202026-12-12%20193935.png) | ![Vaults & Asset Custody](ref/Screenshot%202026-12-12%20193955.png) |
| ![Transaction & Transfer Engine](ref/Screenshot%202026-12-12%20194009.png) | ![Policy & Governance Console](ref/Screenshot%202026-12-12%20194020.png) |

---

## System Architecture & Connectivity Diagram

```
                                ┌──────────────────────────────────────────────┐
                                │          Institutional Web Console           │
                                │         (React 18 + Vite + Tailwind)         │
                                └──────────────────────┬───────────────────────┘
                                                       │ HTTP / WebSocket (Port 5173 / 80)
                                                       ▼
┌──────────────────────────────────────────────────────────────────────────────────────────────────┐
│                                COFFER Universal Platform Container                               │
│                                                                                                  │
│   ┌──────────────────────────────────────────────────────────────────────────────────────────┐   │
│   │                                  Nginx Reverse Proxy                                     │   │
│   │         • Serves Compiled SPA Console Static Bundle (/usr/share/nginx/html)             │   │
│   │         • Proxies /api/console/* and /v1/* to Internal Node.js API (Port 3000)           │   │
│   │         • Serves Modular OpenAPI 3.0.3 Specification (/openapi.json)                    │   │
│   └────────────────────────────────────────────┬─────────────────────────────────────────────┘   │
│                                                │                                                 │
│                                                ▼                                                 │
│   ┌──────────────────────────────────────────────────────────────────────────────────────────┐   │
│   │                             COFFER Core Custody Server (Port 3000)                       │   │
│   │                                                                                          │   │
│   │   ┌──────────────────────────┐   ┌──────────────────────────┐   ┌────────────────────┐   │   │
│   │   │ Fireblocks API Facade    │   │ Institutional Console API│   │ Developer Portal   │   │   │
│   │   │ (/v1/* REST Endpoints)   │   │ (/api/console/*)         │   │ (/docs, OpenAPI)   │   │   │
│   │   └────────────┬─────────────┘   └────────────┬─────────────┘   └─────────┬──────────┘   │   │
│   │                └──────────────────────┬───────┘                               │          │   │
│   │                                       ▼                                       │          │   │
│   │                        ┌───────────────────────────────┐                      │          │   │
│   │                        │      TAP Policy Engine        │                      │          │   │
│   │                        │  • Dual-Control Quorum Check  │                      │          │   │
│   │                        │  • Velocity & Asset Allowlist │                      │          │   │
│   │                        │  • Ed25519 Grant Issuance     │                      │          │   │
│   │                        └──────────────┬────────────────┘                      │          │   │
│   │                                       │                                       │          │   │
│   │                                       ▼                                       │          │   │
│   │                        ┌───────────────────────────────┐                      │          │   │
│   │                        │     Multi-Chain Adapters      │                      │          │   │
│   │                        │  • EVM (Sepolia, Base, Amoy)  │                      │          │   │
│   │                        │  • Bitcoin (SegWit P2WPKH)    │                      │          │   │
│   │                        │  • Solana (Devnet Ed25519)    │                      │          │   │
│   │                        │  • TRON (TRC-20 Base58)       │                      │          │   │
│   │                        └──────────────┬────────────────┘                      │          │   │
│   └───────────────────────────────────────┼───────────────────────────────────────┼──────────┘   │
└───────────────────────────────────────────┼───────────────────────────────────────┼──────────────┘
                                            │                                       │
                    ┌───────────────────────┴───────────────────────┐               │
                    │                                               │               │
                    ▼ (Port 50051)                                  ▼               ▼
┌───────────────────────────────────────┐   ┌───────────────────────────────┐   ┌───────────────────┐
│     MPCIUM 3-Node Sovereign Network   │   │       Authoritative State     │   │ Fystack Indexer   │
│                                       │   │                               │   │                   │
│ ┌──────────────┐    ┌──────────────┐  │   │  ┌─────────────────────────┐  │   │ ┌───────────────┐ │
│ │ Node 1 (AWS) │    │ Node 2 (GCP) │  │   │  │ MySQL 8 Core DB         │  │   │ │ Postgres DB   │ │
│ └──────┬───────┘    └──────┬───────┘  │   │  │ Port 3308 / coffer_db   │  │   │ │ Port 5432     │ │
│        │                   │          │   │  └─────────────────────────┘  │   │ └───────────────┘ │
│        └─────────┬─────────┘          │   │  ┌─────────────────────────┐  │   │ ┌───────────────┐ │
│                  ▼                    │   │  │ Redis 7 Sync Cache      │  │   │ │ NATS Streaming│ │
│         ┌─────────────────┐           │   │  │ Port 6379 (Nonce Lock)  │  │   │ │ Port 4222     │ │
│         │ Node 3 (On-Prem)│           │   │  └─────────────────────────┘  │   │ └───────────────┘ │
│         └─────────────────┘           │   └───────────────────────────────┘   └───────────────────┘
│  2-of-3 Threshold ECDSA & Ed25519     │
└──────────────────┬────────────────────┘
                   │ Threshold Signature (r, s, v)
                   ▼
┌──────────────────────────────────────────────────────────────────────────────────────────────────┐
│                                     Live Multi-Chain RPC Nodes                                   │
│    • Ethereum Sepolia   • Polygon Amoy   • Base Sepolia   • Arbitrum   • Bitcoin   • Solana      │
└──────────────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## Key Features

1. **Dual-Destination Transfer Engine**:
   - **Vault Name Transfers**: Send assets directly between organizational vaults using an auto-filtered dropdown. Resolves destination deposit addresses on-chain in real-time with instant balance preview.
   - **Wallet Address Transfers**: Traditional external blockchain transfers with comprehensive preflight checks and gas parameter customization.
2. **Universal All-in-One Container**:
   - Single multi-stage Docker build packaging the React 18 console, Node.js API, Prisma ORM, and Nginx reverse proxy into a unified container image with automated database migrations and zero manual steps.
3. **Fireblocks Platform API v2 Compatibility**:
   - 83+ endpoints spanning 33 categories covering Vaults, Wallets, Transfers, Fees, Gas Station, TAP Policies, Users, and Webhooks.
   - Drop-in SDK compatibility with Fireblocks Python, TypeScript, and Java SDKs.
4. **MPCIUM 2-of-3 Sovereign Key Custody**:
   - Zero private keys in memory. All signing operations require threshold quorum across 3 distributed nodes (AWS us-east-1, GCP europe-west3, and On-Premises Tier-4 HSM).
   - Pre-broadcast cryptographic verification recovering signer public address from raw $(r, s, yParity)$ before broadcasting to RPC nodes.
5. **Developer & Documentation Portal (`/docs`)**:
   - Self-hosted API documentation matching institutional developer standards.
   - Interactive guides, connectivity diagrams, SDK code samples, and raw OpenAPI 3.0 specification download (`/openapi.json`).

---

## Docker Deployment (Seamless Universal Container)

COFFER is engineered with a **zero-configuration, multi-stage production container architecture**. You can clone this repository to **any new machine or operating system** (Ubuntu/Debian, macOS Apple Silicon/Intel, or Windows WSL 2) and boot the entire custody infrastructure with a single command.

```
┌─────────────────────────────────────────────────────────────────────────────────────────────┐
│                                 DOCKER COMPOSE ECOSYSTEM                                    │
│                                                                                             │
│  ┌─────────────────────────┐     ┌──────────────────────────┐     ┌──────────────────────┐  │
│  │   coffer_db (MySQL 8)   │◄────┤   coffer_app (Universal) │────►│ coffer_redis (Redis) │  │
│  │   • Port 3308 on Host   │     │   • Nginx Reverse Proxy  │     │ • Port 6379 on Host  │  │
│  │   • Auto Schema Push    │     │   • React 18 Console     │     │ • Nonce Locks & FIFO │  │
│  │   • Baseline Seeder     │     │   • Node.js 20 API Engine│     │ • Idempotency Cache  │  │
│  │   • Persistent Volume   │     │   • Ports 5173, 80, 3000 │     │ • Persistent Volume  │  │
│  └─────────────────────────┘     └──────────────┬───────────┘     └──────────────────────┘  │
│                                                 │                                           │
└─────────────────────────────────────────────────┼───────────────────────────────────────────┘
                                                  │ host.docker.internal
                                                  ▼
                        ┌──────────────────────────────────────────────────┐
                        │   Host Machine Services (MPCIUM / Indexer / RPC) │
                        └──────────────────────────────────────────────────┘
```

---

### 1. Zero-Config One-Liner Quickstart (Recommended)

On any machine with Docker and Docker Compose installed:

```bash
# 1. Clone the repository
git clone https://github.com/your-org/coffer.git
cd coffer

# 2. Build and boot all services in the background
docker compose up --build -d
```

#### What happens automatically during boot:
1. **Database Health Verification**: `coffer_db` (MySQL 8) and `coffer_redis` (Redis 7) initialize with automated health-check probes.
2. **Automated Schema Synchronization**: `coffer_app` waits for MySQL readiness and executes `npx prisma db push --skip-generate`, dynamically creating all relational tables without manual migration scripts.
3. **Idempotent Baseline Seeding**: Runs `node prisma/seed.js`, provisioning the root institution tenant, primary treasury workspace, and cryptographically hashed master admin (`admin@coffer.local` / `Admin123!`).
4. **Service Launch**: Launches the core custody API server on internal port `3000` and starts the Nginx reverse proxy serving the compiled React 18 SPA Console on ports `80` and `5173`.

---

### 2. Cross-Platform Operating System Support

| Operating System | Supported | Architecture | Notes |
| :--- | :---: | :--- | :--- |
| **Linux (Ubuntu, Debian, RHEL, Arch)** | ✅ | `x86_64` / `arm64` | Native Docker Engine 24+ & Compose v2. Works rootless or in `docker` group. |
| **macOS (Apple Silicon M1/M2/M3/M4)** | ✅ | `arm64` (aarch64) | Native multi-arch support via Node 20 Slim/Alpine base images. |
| **macOS (Intel Core)** | ✅ | `x86_64` | Standard Docker Desktop for Mac. |
| **Windows 10 / 11 (WSL 2)** | ✅ | `x86_64` | Docker Desktop with WSL2 backend or native Docker in Ubuntu/Kali WSL. |

> [!TIP]
> **Windows CRLF Line Ending Protection**: Windows Git checkouts frequently corrupt bash scripts by inserting `\r\n` (CRLF) line endings. COFFER includes both a repository-level [`.gitattributes`](file:///.gitattributes) file and an automated `sed -i 's/\r$//'` sanitation step in the `Dockerfile`. You will **never** encounter `/bin/bash^M: bad interpreter` when cloning onto Windows.

---

### 3. Container Ports & Network Routing

When running via Docker Compose, the following ports are mapped to the host machine:

| Port | Service | Target Inside Container | Description |
| :--- | :--- | :--- | :--- |
| **`5173`** | Institutional Web Console | Nginx (Port 5173) | Primary browser console and Developer Docs portal |
| **`80`** | Gateway HTTP Port | Nginx (Port 80) | Production standard HTTP ingress (SPA + API reverse proxy) |
| **`3000`** | Custody Core API | Node.js (Port 3000) | Direct Fireblocks facade (`/v1/*`) and Console API (`/api/*`) |
| **`3308`** | MySQL Database | MySQL (Port 3306) | Core state database (mapped to 3308 to prevent host 3306 conflicts) |
| **`6379`** | Redis Cache | Redis (Port 6379) | Distributed idempotency locks, nonce queues, and event buffer |

---

### 4. Verifying Container Health & Status

After running `docker compose up -d`, verify that all containers are healthy:

```bash
# Check container status (all 3 should show "(healthy)" or "Up")
docker compose ps

# Inspect live application boot logs
docker compose logs -f coffer

# Ping the health check endpoint from your host machine
curl -s http://localhost:5173/health
# Expected Output: {"status":"OK","product":"COFFER Institutional Custody","version":"0.5.0",...}
```

---

### 5. Executing Autonomous Verification Inside Docker

To guarantee that your Docker environment is fully operational and capable of real multi-chain MPC key generation and transaction processing, execute the bundled end-to-end verification script **directly inside the running container**:

```bash
docker exec -it coffer_app node scripts/external_user_e2e_verify.js
```

**Automated Verification Lifecycle:**
1. **Tenant Provisioning**: Registers a brand new external institution tenant via `/v1/auth/register`.
2. **Session Hydration**: Authenticates JWT token via `/v1/auth/me`.
3. **Dual Vault Provisioning**: Creates Vault 1 (`TREASURY`) and Vault 2 (`OPERATIONAL`).
4. **Multi-Chain MPC Key Derivation**: Generates distributed 2-of-3 threshold keys for **Ethereum (Sepolia)**, **USDC (ERC-20)**, **Bitcoin (SegWit P2WPKH)**, and **Solana (Ed25519)**.
5. **TAP Inter-Vault Settlement**: Dispatches a sovereign inter-vault transfer intent from Vault 1 to Vault 2 with dual-control policy authorization.

---

### 6. Executing Test Suite Inside Docker

Verify the complete 156-point cryptographic and custody test suite inside the container environment:

```bash
docker exec -it coffer_app pnpm test
```

---

### 7. Environment Variables Reference

All default environment variables in `docker-compose.yml` are pre-wired for zero-configuration startup. To customize or point to external nodes, adjust the variables below or supply a `.env` file:

| Variable | Default in Container | Description |
| :--- | :--- | :--- |
| `NODE_ENV` | `production` | Node execution environment |
| `PORT` | `3000` | Port for the internal Node.js Express server |
| `DATABASE_URL` | `mysql://coffer_user:coffer_secret_pass@coffer_db:3306/coffer_db` | Connection string to the MySQL container |
| `REDIS_URL` | `redis://coffer_redis:6379` | Connection string to the Redis container |
| `SIGNER_GATEWAY_URL` | `http://host.docker.internal:50051` | gRPC/HTTP gateway to MPCIUM 3-node cluster |
| `INDEXER_POSTGRES_URL`| `postgres://postgres:postgres@host.docker.internal:5432/postgres` | Fystack Multi-Chain Indexer database |
| `NATS_URL` | `nats://host.docker.internal:4222` | NATS JetStream message broker for deposits |
| `RPC_ETH_SEPOLIA` | `https://rpc.sepolia.org` | Primary Ethereum Sepolia RPC endpoint |
| `RPC_POLYGON_AMOY` | `https://rpc-amoy.polygon.technology` | Polygon Amoy testnet RPC endpoint |
| `RPC_BASE_SEPOLIA` | `https://sepolia.base.org` | Base Sepolia testnet RPC endpoint |
| `SOLANA_RPC_URL` | `https://api.devnet.solana.com` | Solana Devnet JSON-RPC endpoint |

---

### 8. Docker Maintenance & Operational Cheat Sheet

```bash
# View aggregated real-time container logs
docker compose logs -f

# View only COFFER application logs
docker compose logs -f coffer

# Rebuild only the application container after code edits
docker compose build coffer && docker compose up -d coffer

# Restart the stack without rebuilding
docker compose restart

# Stop all services (preserves database & volume state)
docker compose down

# Hard Reset: Wipe all containers and clean database volumes
docker compose down -v
docker compose up --build -d

# Open an interactive shell inside the universal container
docker exec -it coffer_app bash

# Direct MySQL CLI access
docker exec -it coffer_db mysql -u coffer_user -pcoffer_secret_pass coffer_db
```

---

## Operating in WSL 2 & Linux Environments

If you are developing or hosting COFFER alongside MPCIUM in WSL 2:

```bash
# Access the workspace via the symlink
cd ~/projects/coffer

# Check container status
docker compose ps

# Follow container logs
docker compose logs -f coffer
```

> [!NOTE]
> If running the MPCIUM gateway natively inside WSL on port `50051`, ensure Windows port forwarding is active so Docker containers can communicate via `host.docker.internal:50051`:
> ```powershell
> netsh interface portproxy add v4tov4 listenport=50051 listenaddress=0.0.0.0 connectport=50051 connectaddress=172.22.214.143
> ```

---

## External Institution Client Verification

COFFER includes an end-to-end autonomous onboarding verification script that registers a real institutional tenant, provisions multi-chain MPC wallets, and creates an inter-vault transfer:

```bash
# Execute end-to-end verification script
node backend/scripts/external_user_e2e_verify.js
```

**Verification Sequence:**
1. **Tenant Provisioning**: Registers an external institution via `POST /v1/auth/register`.
2. **Session Verification**: Verifies JWT session hydration via `GET /v1/auth/me`.
3. **Dual Vault Creation**: Provisions Vault 1 (`TREASURY`) and Vault 2 (`OPERATIONAL`).
4. **MPC Distributed Key Generation (DKG)**: Generates 2-of-3 threshold keys for **ETH**, **USDC**, **BTC**, and **SOL**.
5. **Internal Transfer**: Dispatches inter-vault transfer intent from Vault 1 to Vault 2 with cryptographic TAP policy approval.

---

## Local Development (pnpm Workspace)

### 1. Prerequisites
- **Node.js**: `v20.0.0+`
- **pnpm**: `v9+` (`corepack enable && corepack prepare pnpm@latest --activate`)
- **Docker**: For running MySQL and Redis dependencies

### 2. Dependency Installation
```bash
pnpm install
```

### 3. Database Initialization & Schema Push
```bash
# Push Prisma schema to MySQL
pnpm prisma:push

# Run institutional baseline seeder
pnpm seed
```

### 4. Running Development Servers
```bash
# Start both Backend and Frontend concurrently
pnpm dev

# Or start individually:
pnpm dev:backend   # Express API server on http://localhost:3000
pnpm dev:frontend  # Vite Console on http://localhost:5173
```

### 5. Running the Automated Test Suite
```bash
pnpm test
```
Executes unit and integration test suites:
- Multi-Chain Adapters (EVM, Bitcoin SegWit, Solana Ed25519, TRON)
- TAP Policy Engine & Ed25519 Quorum Grant Generator
- Fireblocks v2 API Facade & Idempotency Filter
- Outbox Webhook Dispatcher & State Machine Workers

---

## Developer Center & API Documentation (`/docs`)

Access the comprehensive Developer Documentation portal by navigating to **[http://localhost:5173/docs](http://localhost:5173/docs)**.

- **Guides**: Complete onboarding, self-custody infrastructure architecture, postman collection, and security best practices.
- **API Reference**: 83+ interactive endpoints across Vault Accounts, Wallets, Transactions, Policies, and Webhooks.
- **SDKs & Tools**: Code snippets for TypeScript, Python, and Java.
- **Raw OpenAPI Spec**: Download the full specification at **[`/openapi.json`](file:///c:/Users/anask/Desktop/Coffer/openapi.json)**.

---

## Default Administrative Credentials

| Parameter | Value |
| :--- | :--- |
| **Console URL** | `http://localhost:5173` |
| **API Base URL** | `http://localhost:3000` |
| **Master Admin Email** | `admin@coffer.local` |
| **Master Password** | `Admin123!` |
| **Tenant** | `COFFER Institutional Custody` |

---

## License

Distributed under the **Apache 2.0 License**. See [LICENSE](file:///c:/Users/anask/Desktop/Coffer/README.md) for details.
