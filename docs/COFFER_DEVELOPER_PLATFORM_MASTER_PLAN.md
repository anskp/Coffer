# COFFER Developer Platform Master Specification

**Document ID:** COFFER-SPEC-DEVELOPER-PLATFORM-01  
**Product Vision:** The Digital Asset Custody Infrastructure Platform Developers Build On  
**Target Market:** Developers, Web3 Startups, Crypto Exchanges, Fintechs, and Payment Platforms  
**Date:** November 12, 2026  
**Status:** DRAFT FOR APPROVAL  

---

## 1. Product Vision & Positioning

COFFER is an **API-first, self-hosted digital asset custody infrastructure platform**. It bridges the gap between raw MPC signing libraries and full-scale institutional custody by packaging distributed key management, multi-chain transaction serialization, dual-control policy governance, and blockchain connectivity into clean, developer-friendly interfaces.

### Core Philosophy
1. **Developer First:** Everything that can be done in the console UI must be achievable via clean, documented REST endpoints and an official TypeScript SDK.
2. **Zero Cryptographic Friction:** Developers never handle raw private keys, MPC shares, or complex network sighashes directly in their application code.
3. **Institutional Security by Default:** Granular role-based access, dual-control approval quorums (TAP), allowlists, and emergency break-glass controls protect every outgoing transaction.
4. **Self-Hosted Sovereign Control:** Organizations deploy COFFER entirely within their own infrastructure boundaries (AWS, GCP, bare metal, hybrid) with zero external key escrow.

---

## 2. Core Product Pillars

```
┌────────────────────────────────────────────────────────────────────────┐
│                        COFFER PRODUCT PILLARS                          │
├────────────────────────────────────────────────────────────────────────┤
│ 1. Institutional MPC Custody (EOA, Multi-Curve SECP256K1 & ED25519)    │
│ 2. Transaction Governance (TAP Quorums, Allowlists, Emergency Pause)   │
│ 3. Treasury Automation (Sweeping, Gas Fueling, Reconciliation)         │
│ 4. Multi-Chain Infrastructure (EVM, Bitcoin, Solana, TRON)             │
│ 5. Developer Platform & Experience (Portal, SDK, Sandbox, Webhooks)    │
│ 6. Operations & Compliance (Audit Logging, Monitoring, Health)         │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 3. Developer Application & Scoped Credential Model

Rather than treating API keys as simple administrative user tokens, COFFER introduces the **Developer Application** domain model:

```
Tenant (Organization)
  └── Developer Applications (e.g., "Exchange Deposit Service", "Payment Rails")
        ├── Environment (SANDBOX | PRODUCTION)
        ├── Scoped API Credentials (prefix: `coff_live_` or `coff_test_`)
        │     └── Permissions (e.g., `["wallets:read", "transfers:create"]`)
        ├── Dedicated Webhook Subscriptions
        └── Rate Limit Tier (e.g., 600 RPM)
```

### Permission Scopes Matrix:
- `wallets:read` - Query vaults, wallets, balances, and multi-chain addresses.
- `wallets:create` - Provision new vault accounts and derive chain addresses.
- `transfers:create` - Create new transaction intents (subject to TAP policy evaluation).
- `transfers:approve` - Record authorized approval decisions (requires approver entitlement).
- `webhooks:manage` - Register endpoints, view delivery logs, and replay events.
- `audit:read` - Inspect immutable state transitions and system audit trails.

---

## 4. Product Roadmap: Phase 1 through Phase 7

| Phase | Domain | Core Features | Status |
| :--- | :--- | :--- | :--- |
| **Phase 1** | Foundation & MPC | Tenancy, RBAC, MPCIUM 2-of-3 cluster, Signer Gateway, Ed25519 grants | **VERIFIED** (Parts 1 & 2) |
| **Phase 2** | Blockchain Multi-Chain | EVM (ETH, BNB), Bitcoin (P2WPKH Bech32), Solana (Ed25519), TRON | **VERIFIED** (Parts 3 & 5) |
| **Phase 3** | Policy & Security | TAP Policy Engine, Quorums, Allowlists, Emergency pause, Fireblocks API | **VERIFIED** (Part 4) |
| **Phase 4** | Developer Platform | Developer Portal, TypeScript SDK, Sandbox, Scoped API keys, Webhooks | **VERIFIED & OPERATIONAL** |
| **Phase 5** | Treasury Automation | Automated sweeping rules, Gas Station auto-fueling, UTXO consolidation | Planned |
| **Phase 6** | Institutional Connectors | KYT/AML address screening integrations, Counterparty directory | Planned |
| **Phase 7** | Enterprise Scale & HA | Kubernetes manifests, High Availability, Disaster Recovery runbooks | Planned |

---

## 5. Phase 4 Implementation & Verification Summary

### 5.1 Data Model
- `DeveloperApplication`: Represents an isolated client software application (e.g., "Exchange Withdrawal Pipeline", "Fintech Mobile App") bounded by tenant, environment (`SANDBOX` vs `PRODUCTION`), status, and rate limit tiers (e.g. 600 RPM).
- `DeveloperApiKey`: Stores cryptographically secure API credentials with environment-aware prefixes (`coff_live_` and `coff_test_`), SHA-256 hash lookup, and granular permission scopes (`wallets:read`, `wallets:write`, `transfers:read`, `transfers:create`, `transfers:approve`, `webhooks:manage`, `audit:read`).
- `DeveloperEventLog`: Real-time request telemetry capturing application ID, key ID, endpoint, HTTP method, status code, latency (ms), and client IP.

### 5.2 Middleware & Route Guards
- `developerAuthMiddleware`: Authenticates Bearer tokens (`coff_...`) and `x-api-key` headers via timing-safe SHA-256 lookup, attaches developer application context, and records asynchronous performance metrics.
- `requireScope(scope)`: High-precision permission guard blocking unprivileged developer tokens with HTTP 403 `INSUFFICIENT_SCOPE` while allowing internal administrative console sessions to pass through unhindered.

### 5.3 Official `@coffer/sdk` Package (`sdk/`)
- Pure ES Module with zero external runtime dependencies using native `fetch` and standard Node.js crypto.
- Type definitions (`index.d.ts`) covering all domains (Vaults, Wallets, Transfers, Developer, Webhooks).
- Automatic environment deduction (`coff_test_` -> sandbox, `coff_live_` -> production).
- Strict integer base-unit validation: Automatically rejects floating-point amounts before network transmission.
- Cryptographic timing-safe HMAC-SHA256 signature verifier (`verifySignature`).

### 5.4 Developer Center UI (`frontend/src/pages/DeveloperCenter.jsx`)
- Applications & API Keys management with one-time raw secret reveal modal.
- Webhook endpoints manager with HMAC secret viewer and interactive event dispatch simulation tool.
- Swagger UI / OpenAPI 3.0 explorer links (`/docs`, `/openapi.json`).
- SDK Quickstart with copy-pasteable recipes for TypeScript/Node.js, Python, and cURL.
- Live API request telemetry table with response latency indicators.

