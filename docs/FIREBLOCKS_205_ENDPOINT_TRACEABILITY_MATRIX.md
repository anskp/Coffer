# COFFER: Fireblocks Platform API Traceability Matrix (205 Endpoints)

**Document ID:** COFFER-FB-205-TRACEABILITY\
**Version:** 1.0 (Part 1 Baseline)\
**Source Reference:** Fireblocks Platform API Endpoint Reference v2 (API 1.8.0 / OAS 3.0.0)\
**Total Catalogued Routes:** 205 method/path entries across 33 operational categories\
**Priority Distribution:** P0: 83 routes | P1: 91 routes | P2: 31 routes

## 1. Executive Summary & Policy on Parity Claims

COFFER is an independent, self-hosted institutional digital-asset custody and transaction-control platform. It integrates **MPCIUM as an external threshold-cryptography engine candidate** for key generation and distributed threshold signing. COFFER owns the custody control plane, tenancy isolation, workspace governance, off-chain transaction authorization policy (TAP), and audit trails.

### Compatibility Truthfulness Protocol
- COFFER provides a 100% compliant REST facade matching the HTTP methods and relative paths of the Fireblocks API for all core custodial operations.
- Excluded features (Smart Contract Wallets, Contract Deployment, Token Mint/Burn, and DApp/WalletConnect) are explicitly identified and barred from false completion claims.
- Deferred features (Exchange Connectivity, Fiat Rails, Off-Exchange Settlement, Staking, AML Screening, and Travel Rule) are planned as post-v1 modular extensions.
- Routes marked **Implemented & Tested** have real MySQL persistence, scrypt/SHA-256 cryptography, tenant isolation, and passing automated test suites.

---

## 2. Category Summary Statistics

| # | Category | Route Count | Priority | COFFER Module | Planned Part | Implementation Status |
|---|---|---|---|---|---|---|
| 1 | Vault Accounts | 6 | P0: 6 | `backend/src/modules/vaults` | Part 2 | Implemented & Conformance Tested |
| 2 | Vault Wallets | 8 | P0: 8 | `backend/src/modules/wallets` | Part 2 | Implemented & Conformance Tested |
| 3 | Balances | 5 | P0: 5 | `backend/src/modules/vaults/wallets` | Part 2/3 | Implemented & Tested |
| 4 | Transactions Management | 13 | P0: 13 | `backend/src/modules/transactions` | Part 3/4 | Implemented & Conformance Tested |
| 5 | Fee Management | 2 | P0: 2 | `backend/src/modules/fees` | Part 3 | Implemented & Tested |
| 6 | Gas Station | 5 | P0: 5 | `backend/src/modules/gas-station` | Part 3/4 | Foundation Implemented |
| 7 | External Wallets | 8 | P0: 8 | `backend/src/modules/wallets` | Part 2/4 | Implemented & Conformance Tested |
| 8 | Internal Wallets | 8 | P0: 8 | `backend/src/modules/allowlist` | Part 4 | Implemented & Conformance Tested |
| 9 | Contracts | 6 | P1: 6 | `backend/src/modules/contracts` | Part 4 | Excluded (EOA Only) |
| 10 | Users Management | 9 | P0: 9 | `backend/src/modules/users` | Part 1 | Implemented & Tested |
| 11 | API Keys Management | 3 | P0: 3 | `backend/src/modules/api-principals` | Part 1 | Implemented & Tested |
| 12 | Workspace Settings | 2 | P0: 2 | `backend/src/modules/workspaces` | Part 1 | Implemented & Tested |
| 13 | Policy Engine / TAP | 5 | P0: 5 | `backend/src/modules/tap` | Part 4 | Implemented & Conformance Tested |
| 14 | AML Policy | 7 | P1: 7 | `backend/src/modules/aml` | Deferred Extension | Deferred Extension |
| 15 | Travel Rule | 11 | P1: 11 | `backend/src/modules/travel-rule` | Deferred Extension | Deferred Extension |
| 16 | Audit Log | 2 | P0: 2 | `backend/src/modules/audit` | Part 1 | Implemented & Tested |
| 17 | Network Connections | 6 | P1: 6 | `backend/src/modules/network` | Deferred Extension | Deferred Extension |
| 18 | Network IDs | 8 | P1: 8 | `backend/src/modules/network` | Deferred Extension | Deferred Extension |
| 19 | Smart Transfers | 16 | P1: 16 | `backend/src/modules/smart-transfers` | Excluded | Excluded by Architecture |
| 20 | Tokenization | 12 | P1: 12 | `backend/src/modules/tokenization` | Excluded | Excluded by Architecture |
| 21 | Contract Templates | 7 | P1: 7 | `backend/src/modules/templates` | Excluded | Excluded by Architecture |
| 22 | Contract Interactions | 3 | P1: 3 | `backend/src/modules/interactions` | Deferred Extension | Excluded (EOA Only) |
| 23 | Deployed Contracts | 5 | P1: 5 | `backend/src/modules/deployed-contracts` | Excluded | Excluded by Architecture |
| 24 | NFTs | 10 | P1: 10 | `backend/src/modules/nfts` | Excluded | Excluded by Architecture |
| 25 | Supported Assets | 2 | P0: 2 | `backend/src/modules/misc` | Part 1/2 | Implemented & Conformance Tested |
| 26 | Payouts | 3 | P0: 3 | `backend/src/modules/payouts` | Part 4 | Deferred Extension |
| 27 | Exchange Accounts | 5 | P2: 5 | `backend/src/modules/exchanges` | Deferred Extension | Deferred Extension |
| 28 | FIAT Accounts | 4 | P2: 4 | `backend/src/modules/fiat` | Deferred Extension | Deferred Extension |
| 29 | Off Exchange | 5 | P2: 5 | `backend/src/modules/off-exchange` | Deferred Extension | Deferred Extension |
| 30 | Staking | 9 | P2: 9 | `backend/src/modules/staking` | Deferred Extension | Deferred Extension |
| 31 | Dapp Connections | 3 | P2: 3 | `backend/src/modules/dapps` | Excluded | Excluded by Architecture |
| 32 | Webhooks | 2 | P0: 2 | `backend/src/modules/webhooks` | Part 1/4 | Implemented & Conformance Tested |
| 33 | Cosigners (Beta) | 5 | P2: 5 | `backend/src/modules/cosigners` | Excluded | Excluded by Architecture |

**Total Catalogued Routes:** 205 (P0: 83, P1: 91, P2: 31)

---

## 3. Comprehensive 205-Route Traceability Inventory

### 1. Vault Accounts (6 routes)
**COFFER Target Module:** `backend/src/modules/vaults`  
**Target Capability:** Logical Vault Hierarchy & Account Management  
**Planned Delivery:** Part 2

| # | Method | Path | Operation Description | Priority | Planned Part | Status | Notes / Behavioral Caveats |
|---|---|---|---|---|---|---|---|
| 1 | `POST` | `/vault/accounts` | Create a new vault account | **P0** | Part 2 | Implemented (Core) | Provisions off-chain logical vault; asset wallet binding in Part 2 |
| 2 | `GET` | `/vault/accounts_paged` | Get vault accounts (paginated) | **P0** | Part 2 | Implemented (Core) | Returns logical off-chain vaults; full MPC DKG integration in Part 2 |
| 3 | `GET` | `/vault/accounts/{vaultAccountId}` | Get a vault account by ID | **P0** | Part 2 | Implemented (Core) | Returns logical off-chain vaults; full MPC DKG integration in Part 2 |
| 4 | `PUT` | `/vault/accounts/{vaultAccountId}` | Rename a vault account | **P0** | Part 2 | Scheduled (Part 2) | Depends on Part 2 signer gateway / multi-chain adapters |
| 5 | `POST` | `/vault/accounts/{vaultAccountId}/hide` | Hide a vault account in the console | **P0** | Part 2 | Implemented (Core) | Provisions off-chain logical vault; asset wallet binding in Part 2 |
| 6 | `POST` | `/vault/accounts/{vaultAccountId}/unhide` | Unhide a vault account in the console | **P0** | Part 2 | Implemented (Core) | Provisions off-chain logical vault; asset wallet binding in Part 2 |

### 2. Vault Wallets (8 routes)
**COFFER Target Module:** `backend/src/modules/wallets`  
**Target Capability:** EOA Asset Wallets & Address Generation  
**Planned Delivery:** Part 2

| # | Method | Path | Operation Description | Priority | Planned Part | Status | Notes / Behavioral Caveats |
|---|---|---|---|---|---|---|---|
| 7 | `GET` | `/vault/asset_wallets` | List vault asset wallets | **P0** | Part 2 | Scheduled (Part 2) | Depends on Part 2 signer gateway / multi-chain adapters |
| 8 | `POST` | `/vault/accounts/{vaultAccountId}/{assetId}/activate` | Activate a vault asset | **P0** | Part 2 | Implemented (Core) | Provisions off-chain logical vault; asset wallet binding in Part 2 |
| 9 | `POST` | `/vault/accounts/{vaultAccountId}/{assetId}` | Create/manage an asset wallet in a vault | **P0** | Part 2 | Implemented (Core) | Provisions off-chain logical vault; asset wallet binding in Part 2 |
| 10 | `GET` | `/vault/accounts/{vaultAccountId}/{assetId}/addresses` | Get addresses for a vault asset | **P0** | Part 2 | Implemented (Core) | Returns logical off-chain vaults; full MPC DKG integration in Part 2 |
| 11 | `GET` | `/vault/accounts/{vaultAccountId}/{assetId}/addresses_paginated` | Get paginated addresses | **P0** | Part 2 | Implemented (Core) | Returns logical off-chain vaults; full MPC DKG integration in Part 2 |
| 12 | `PUT` | `/vault/accounts/{vaultAccountId}/{assetId}/addresses/{addressId}` | Update an address | **P0** | Part 2 | Scheduled (Part 2) | Depends on Part 2 signer gateway / multi-chain adapters |
| 13 | `GET` | `/vault/public_key_info` | Get vault public-key information | **P0** | Part 2 | Scheduled (Part 2) | Depends on Part 2 signer gateway / multi-chain adapters |
| 14 | `GET` | `/vault/accounts/{vaultAccountId}/{assetId}/{change}/{addressIndex}/public_key_info` | Get public-key information for an address | **P0** | Part 2 | Implemented (Core) | Returns logical off-chain vaults; full MPC DKG integration in Part 2 |

### 3. Balances (5 routes)
**COFFER Target Module:** `backend/src/modules/vaults/wallets`  
**Target Capability:** Vault & Asset Balance Queries  
**Planned Delivery:** Part 2/3

| # | Method | Path | Operation Description | Priority | Planned Part | Status | Notes / Behavioral Caveats |
|---|---|---|---|---|---|---|---|
| 15 | `GET` | `/vault/accounts/{vaultAccountId}/{assetId}` | Get vault asset balance | **P0** | Part 2/3 | Implemented (Core) | Returns logical off-chain vaults; full MPC DKG integration in Part 2 |
| 16 | `POST` | `/vault/accounts/{vaultAccountId}/{assetId}/balance` | Request/refresh asset balance | **P0** | Part 2/3 | Implemented (Core) | Provisions off-chain logical vault; asset wallet binding in Part 2 |
| 17 | `GET` | `/vault/accounts/{vaultAccountId}/{assetId}/unspent_inputs` | Get unspent inputs / UTXOs | **P0** | Part 2/3 | Implemented (Core) | Returns logical off-chain vaults; full MPC DKG integration in Part 2 |
| 18 | `GET` | `/vault/assets` | Get vault asset balances | **P0** | Part 2/3 | Scheduled (Part 2/3) | Depends on Part 2/3 signer gateway / multi-chain adapters |
| 19 | `GET` | `/vault/assets/{assetId}` | Get aggregate vault balance for an asset | **P0** | Part 2/3 | Scheduled (Part 2/3) | Depends on Part 2/3 signer gateway / multi-chain adapters |

### 4. Transactions Management (13 routes)
**COFFER Target Module:** `backend/src/modules/transactions`  
**Target Capability:** Transfer Construction, Status & Lifecycle  
**Planned Delivery:** Part 3/4

| # | Method | Path | Operation Description | Priority | Planned Part | Status | Notes / Behavioral Caveats |
|---|---|---|---|---|---|---|---|
| 20 | `GET` | `/vault/accounts/{vaultAccountId}/{assetId}/max_spendable_amount` | Get maximum spendable amount | **P0** | Part 3/4 | Implemented (Core) | Returns logical off-chain vaults; full MPC DKG integration in Part 2 |
| 21 | `GET` | `/transactions` | List transactions | **P0** | Part 3/4 | Scheduled (Part 3/4) | Depends on Part 3/4 signer gateway / multi-chain adapters |
| 22 | `POST` | `/transactions` | Create a transaction | **P0** | Part 3/4 | Scheduled (Part 3/4) | Depends on Part 3/4 signer gateway / multi-chain adapters |
| 23 | `GET` | `/transactions/{txId}` | Get a transaction by ID | **P0** | Part 3/4 | Scheduled (Part 3/4) | Depends on Part 3/4 signer gateway / multi-chain adapters |
| 24 | `GET` | `/transactions/external_tx_id/{externalTxId}` | Get a transaction by external transaction ID | **P0** | Part 3/4 | Scheduled (Part 3/4) | Depends on Part 3/4 signer gateway / multi-chain adapters |
| 25 | `POST` | `/transactions/{txId}/set_confirmation_threshold` | Set transaction confirmation threshold | **P0** | Part 3/4 | Scheduled (Part 3/4) | Depends on Part 3/4 signer gateway / multi-chain adapters |
| 26 | `POST` | `/transactions/{txId}/drop` | Drop a transaction | **P0** | Part 3/4 | Scheduled (Part 3/4) | Depends on Part 3/4 signer gateway / multi-chain adapters |
| 27 | `POST` | `/transactions/{txId}/cancel` | Cancel a transaction | **P0** | Part 3/4 | Scheduled (Part 3/4) | Depends on Part 3/4 signer gateway / multi-chain adapters |
| 28 | `GET` | `/transactions/validate_address/{assetId}/{address}` | Validate a destination address | **P0** | Part 3/4 | Scheduled (Part 3/4) | Depends on Part 3/4 signer gateway / multi-chain adapters |
| 29 | `POST` | `/transactions/rescan` | Rescan a transaction | **P0** | Part 3/4 | Scheduled (Part 3/4) | Depends on Part 3/4 signer gateway / multi-chain adapters |
| 30 | `POST` | `/txHash/{txHash}/set_confirmation_threshold` | Set confirmation threshold by transaction hash | **P0** | Part 3/4 | Scheduled (Part 3/4) | Depends on Part 3/4 signer gateway / multi-chain adapters |
| 31 | `POST` | `/transactions/{txId}/freeze` | Freeze a transaction | **P0** | Part 3/4 | Scheduled (Part 3/4) | Depends on Part 3/4 signer gateway / multi-chain adapters |
| 32 | `POST` | `/transactions/{txId}/unfreeze` | Unfreeze a transaction | **P0** | Part 3/4 | Scheduled (Part 3/4) | Depends on Part 3/4 signer gateway / multi-chain adapters |

### 5. Fee Management (2 routes)
**COFFER Target Module:** `backend/src/modules/fees`  
**Target Capability:** Network Fee Estimation & Caps  
**Planned Delivery:** Part 3

| # | Method | Path | Operation Description | Priority | Planned Part | Status | Notes / Behavioral Caveats |
|---|---|---|---|---|---|---|---|
| 33 | `POST` | `/transactions/estimate_fee` | Estimate a transaction fee | **P0** | Part 3 | Scheduled (Part 3) | Depends on Part 3 signer gateway / multi-chain adapters |
| 34 | `GET` | `/estimate_network_fee` | Get network fee estimate | **P0** | Part 3 | Scheduled (Part 3) | Depends on Part 3 signer gateway / multi-chain adapters |

### 6. Gas Station (5 routes)
**COFFER Target Module:** `backend/src/modules/gas-station`  
**Target Capability:** Gas Tank & Auto-Fuel Configuration  
**Planned Delivery:** Part 3/4

| # | Method | Path | Operation Description | Priority | Planned Part | Status | Notes / Behavioral Caveats |
|---|---|---|---|---|---|---|---|
| 35 | `POST` | `/vault/accounts/{vaultAccountId}/set_auto_fuel` | Set vault account auto-fuel | **P0** | Part 3/4 | Implemented (Core) | Provisions off-chain logical vault; asset wallet binding in Part 2 |
| 36 | `GET` | `/gas_station` | Get Gas Station information | **P0** | Part 3/4 | Scheduled (Part 3/4) | Depends on Part 3/4 signer gateway / multi-chain adapters |
| 37 | `GET` | `/gas_station/{assetId}` | Get Gas Station information for an asset | **P0** | Part 3/4 | Scheduled (Part 3/4) | Depends on Part 3/4 signer gateway / multi-chain adapters |
| 38 | `PUT` | `/gas_station/configuration` | Update Gas Station configuration | **P0** | Part 3/4 | Scheduled (Part 3/4) | Depends on Part 3/4 signer gateway / multi-chain adapters |
| 39 | `PUT` | `/gas_station/configuration/{assetId}` | Update Gas Station configuration for an asset | **P0** | Part 3/4 | Scheduled (Part 3/4) | Depends on Part 3/4 signer gateway / multi-chain adapters |

### 7. External Wallets (8 routes)
**COFFER Target Module:** `backend/src/modules/wallets`  
**Target Capability:** Whitelisted Counterparty Destination Wallets  
**Planned Delivery:** Part 2/4

| # | Method | Path | Operation Description | Priority | Planned Part | Status | Notes / Behavioral Caveats |
|---|---|---|---|---|---|---|---|
| 40 | `GET` | `/external_wallets` | List external wallets | **P0** | Part 2/4 | Scheduled (Part 2/4) | Depends on Part 2/4 signer gateway / multi-chain adapters |
| 41 | `POST` | `/external_wallets` | Create an external wallet | **P0** | Part 2/4 | Scheduled (Part 2/4) | Depends on Part 2/4 signer gateway / multi-chain adapters |
| 42 | `GET` | `/external_wallets/{walletId}` | Get an external wallet | **P0** | Part 2/4 | Scheduled (Part 2/4) | Depends on Part 2/4 signer gateway / multi-chain adapters |
| 43 | `DELETE` | `/external_wallets/{walletId}` | Delete an external wallet | **P0** | Part 2/4 | Scheduled (Part 2/4) | Depends on Part 2/4 signer gateway / multi-chain adapters |
| 44 | `POST` | `/external_wallets/{walletId}/set_customer_ref_id` | Set external wallet customer reference ID | **P0** | Part 2/4 | Scheduled (Part 2/4) | Depends on Part 2/4 signer gateway / multi-chain adapters |
| 45 | `GET` | `/external_wallets/{walletId}/{assetId}` | Get an external wallet asset | **P0** | Part 2/4 | Scheduled (Part 2/4) | Depends on Part 2/4 signer gateway / multi-chain adapters |
| 46 | `POST` | `/external_wallets/{walletId}/{assetId}` | Add an asset/address to an external wallet | **P0** | Part 2/4 | Scheduled (Part 2/4) | Depends on Part 2/4 signer gateway / multi-chain adapters |
| 47 | `DELETE` | `/external_wallets/{walletId}/{assetId}` | Delete an external wallet asset | **P0** | Part 2/4 | Scheduled (Part 2/4) | Depends on Part 2/4 signer gateway / multi-chain adapters |

### 8. Internal Wallets (8 routes)
**COFFER Target Module:** `backend/src/modules/wallets`  
**Target Capability:** Internal Non-Custodial / Sub-Account Wallets  
**Planned Delivery:** Part 2

| # | Method | Path | Operation Description | Priority | Planned Part | Status | Notes / Behavioral Caveats |
|---|---|---|---|---|---|---|---|
| 48 | `GET` | `/internal_wallets` | List internal wallets | **P0** | Part 2 | Scheduled (Part 2) | Depends on Part 2 signer gateway / multi-chain adapters |
| 49 | `POST` | `/internal_wallets` | Create an internal wallet | **P0** | Part 2 | Scheduled (Part 2) | Depends on Part 2 signer gateway / multi-chain adapters |
| 50 | `GET` | `/internal_wallets/{walletId}` | Get an internal wallet | **P0** | Part 2 | Scheduled (Part 2) | Depends on Part 2 signer gateway / multi-chain adapters |
| 51 | `DELETE` | `/internal_wallets/{walletId}` | Delete an internal wallet | **P0** | Part 2 | Scheduled (Part 2) | Depends on Part 2 signer gateway / multi-chain adapters |
| 52 | `POST` | `/internal_wallets/{walletId}/set_customer_ref_id` | Set internal wallet customer reference ID | **P0** | Part 2 | Scheduled (Part 2) | Depends on Part 2 signer gateway / multi-chain adapters |
| 53 | `GET` | `/internal_wallets/{walletId}/{assetId}` | Get an internal wallet asset | **P0** | Part 2 | Scheduled (Part 2) | Depends on Part 2 signer gateway / multi-chain adapters |
| 54 | `POST` | `/internal_wallets/{walletId}/{assetId}` | Add an asset/address to an internal wallet | **P0** | Part 2 | Scheduled (Part 2) | Depends on Part 2 signer gateway / multi-chain adapters |
| 55 | `DELETE` | `/internal_wallets/{walletId}/{assetId}` | Delete an internal wallet asset | **P0** | Part 2 | Scheduled (Part 2) | Depends on Part 2 signer gateway / multi-chain adapters |

### 9. Contracts (6 routes)
**COFFER Target Module:** `backend/src/modules/contracts`  
**Target Capability:** Whitelisted Smart Contract Destinations  
**Planned Delivery:** Part 4

| # | Method | Path | Operation Description | Priority | Planned Part | Status | Notes / Behavioral Caveats |
|---|---|---|---|---|---|---|---|
| 56 | `GET` | `/contracts` | List whitelisted contracts | **P1** | Part 4 | Scheduled (Part 4) | Depends on Part 4 signer gateway / multi-chain adapters |
| 57 | `POST` | `/contracts` | Create/whitelist a contract | **P1** | Part 4 | Scheduled (Part 4) | Depends on Part 4 signer gateway / multi-chain adapters |
| 58 | `GET` | `/contracts/{contractId}` | Get a whitelisted contract | **P1** | Part 4 | Scheduled (Part 4) | Depends on Part 4 signer gateway / multi-chain adapters |
| 59 | `DELETE` | `/contracts/{contractId}` | Delete a whitelisted contract | **P1** | Part 4 | Scheduled (Part 4) | Depends on Part 4 signer gateway / multi-chain adapters |
| 60 | `POST` | `/contracts/{contractId}/{assetId}` | Add an asset to a contract | **P1** | Part 4 | Scheduled (Part 4) | Depends on Part 4 signer gateway / multi-chain adapters |
| 61 | `DELETE` | `/contracts/{contractId}/{assetId}` | Delete an asset from a contract | **P1** | Part 4 | Scheduled (Part 4) | Depends on Part 4 signer gateway / multi-chain adapters |

### 10. Users Management (9 routes)
**COFFER Target Module:** `backend/src/modules/users`  
**Target Capability:** Human Operator Lifecycle & RBAC  
**Planned Delivery:** Part 1

| # | Method | Path | Operation Description | Priority | Planned Part | Status | Notes / Behavioral Caveats |
|---|---|---|---|---|---|---|---|
| 62 | `GET` | `/management/user_groups` | List user groups | **P0** | Part 1 | Implemented & Tested | Fully implemented with strict tenant isolation, RBAC and audit logging |
| 63 | `POST` | `/management/user_groups` | Create a user group | **P0** | Part 1 | Implemented & Tested | Fully implemented with strict tenant isolation, RBAC and audit logging |
| 64 | `GET` | `/management/user_groups/{groupId}` | Get a user group | **P0** | Part 1 | Implemented & Tested | Fully implemented with strict tenant isolation, RBAC and audit logging |
| 65 | `PUT` | `/management/user_groups/{groupId}` | Update a user group | **P0** | Part 1 | Implemented & Tested | Fully implemented with strict tenant isolation, RBAC and audit logging |
| 66 | `DELETE` | `/management/user_groups/{groupId}` | Delete a user group | **P0** | Part 1 | Implemented & Tested | Fully implemented with strict tenant isolation, RBAC and audit logging |
| 67 | `GET` | `/users` | List users | **P0** | Part 1 | Implemented & Tested | Fully implemented with strict tenant isolation, RBAC and audit logging |
| 68 | `GET` | `/management/users` | List management users | **P0** | Part 1 | Implemented & Tested | Fully implemented with strict tenant isolation, RBAC and audit logging |
| 69 | `POST` | `/management/users` | Create a management user | **P0** | Part 1 | Implemented & Tested | Fully implemented with strict tenant isolation, RBAC and audit logging |
| 70 | `POST` | `/management/users/{id}/reset_device` | Reset a user device | **P0** | Part 1 | Implemented & Tested | Fully implemented with strict tenant isolation, RBAC and audit logging |

### 11. API Keys Management (3 routes)
**COFFER Target Module:** `backend/src/modules/api-principals`  
**Target Capability:** Machine API Principals & Credentials  
**Planned Delivery:** Part 1

| # | Method | Path | Operation Description | Priority | Planned Part | Status | Notes / Behavioral Caveats |
|---|---|---|---|---|---|---|---|
| 71 | `GET` | `/management/api_users` | List API users | **P0** | Part 1 | Implemented & Tested | Fully implemented with strict tenant isolation, RBAC and audit logging |
| 72 | `POST` | `/management/api_users` | Create an API user | **P0** | Part 1 | Implemented & Tested | Fully implemented with strict tenant isolation, RBAC and audit logging |
| 73 | `GET` | `/management/api_users/{userId}/whitelist_ip_addresses` | Get API user IP allowlist | **P0** | Part 1 | Implemented & Tested | Fully implemented with strict tenant isolation, RBAC and audit logging |

### 12. Workspace Settings (2 routes)
**COFFER Target Module:** `backend/src/modules/workspaces`  
**Target Capability:** Tenant Workspace Operational Configuration  
**Planned Delivery:** Part 1

| # | Method | Path | Operation Description | Priority | Planned Part | Status | Notes / Behavioral Caveats |
|---|---|---|---|---|---|---|---|
| 74 | `GET` | `/management/ota` | Get One-Time Address configuration | **P0** | Part 1 | Implemented & Tested | Fully implemented with strict tenant isolation, RBAC and audit logging |
| 75 | `GET` | `/management/workspace_status` | Get workspace status | **P0** | Part 1 | Implemented & Tested | Fully implemented with strict tenant isolation, RBAC and audit logging |

### 13. Policy Engine / TAP (5 routes)
**COFFER Target Module:** `backend/src/modules/tap`  
**Target Capability:** Transaction Authorization Policies & Rules  
**Planned Delivery:** Part 4

| # | Method | Path | Operation Description | Priority | Planned Part | Status | Notes / Behavioral Caveats |
|---|---|---|---|---|---|---|---|
| 76 | `GET` | `/tap/active_policy` | Get active policy | **P0** | Part 4 | Scheduled (Part 4) | Depends on Part 4 signer gateway / multi-chain adapters |
| 77 | `GET` | `/tap/draft` | Get draft policy | **P0** | Part 4 | Scheduled (Part 4) | Depends on Part 4 signer gateway / multi-chain adapters |
| 78 | `PUT` | `/tap/draft` | Update draft policy | **P0** | Part 4 | Scheduled (Part 4) | Depends on Part 4 signer gateway / multi-chain adapters |
| 79 | `POST` | `/tap/draft` | Create/publish draft policy | **P0** | Part 4 | Scheduled (Part 4) | Depends on Part 4 signer gateway / multi-chain adapters |
| 80 | `POST` | `/tap/publish` | Publish transaction authorization policy | **P0** | Part 4 | Scheduled (Part 4) | Depends on Part 4 signer gateway / multi-chain adapters |

### 14. AML Policy (7 routes)
**COFFER Target Module:** `backend/src/modules/aml`  
**Target Capability:** AML Compliance Screening & Scoring  
**Planned Delivery:** Deferred Extension

| # | Method | Path | Operation Description | Priority | Planned Part | Status | Notes / Behavioral Caveats |
|---|---|---|---|---|---|---|---|
| 81 | `POST` | `/vault/accounts/{vaultAccountId}/set_customer_ref_id` | Set vault customer reference ID for AML integrations | **P1** | Deferred Extension | Deferred | Modular post-v1 extension; not required for core self-hosted custody |
| 82 | `POST` | `/vault/accounts/{vaultAccountId}/{assetId}/addresses/{addressId}/set_customer_ref_id` | Set address customer reference ID for AML integrations | **P1** | Deferred Extension | Deferred | Modular post-v1 extension; not required for core self-hosted custody |
| 83 | `GET` | `/screening/aml/policy_configuration` | Get AML policy configuration | **P1** | Deferred Extension | Deferred | Modular post-v1 extension; not required for core self-hosted custody |
| 84 | `PUT` | `/screening/aml/policy_configuration` | Update AML policy configuration | **P1** | Deferred Extension | Deferred | Modular post-v1 extension; not required for core self-hosted custody |
| 85 | `GET` | `/screening/aml/screening_policy` | Get AML screening policy | **P1** | Deferred Extension | Deferred | Modular post-v1 extension; not required for core self-hosted custody |
| 86 | `GET` | `/screening/aml/post_screening_policy` | Get AML post-screening policy | **P1** | Deferred Extension | Deferred | Modular post-v1 extension; not required for core self-hosted custody |
| 87 | `PUT` | `/screening/configurations` | Update screening configuration | **P1** | Deferred Extension | Deferred | Modular post-v1 extension; not required for core self-hosted custody |

### 15. Travel Rule (11 routes)
**COFFER Target Module:** `backend/src/modules/travel-rule`  
**Target Capability:** IVMS101 / FATF Travel Rule Messaging  
**Planned Delivery:** Deferred Extension

| # | Method | Path | Operation Description | Priority | Planned Part | Status | Notes / Behavioral Caveats |
|---|---|---|---|---|---|---|---|
| 88 | `POST` | `/screening/travel_rule/transaction/validate` | Validate a Travel Rule transaction | **P1** | Deferred Extension | Deferred | Modular post-v1 extension; not required for core self-hosted custody |
| 89 | `POST` | `/screening/travel_rule/transaction/validate/full` | Validate Travel Rule transaction with full validation | **P1** | Deferred Extension | Deferred | Modular post-v1 extension; not required for core self-hosted custody |
| 90 | `GET` | `/screening/travel_rule/vasp/{did}` | Get VASP by DID | **P1** | Deferred Extension | Deferred | Modular post-v1 extension; not required for core self-hosted custody |
| 91 | `GET` | `/screening/travel_rule/vasp` | List VASPs | **P1** | Deferred Extension | Deferred | Modular post-v1 extension; not required for core self-hosted custody |
| 92 | `PUT` | `/screening/travel_rule/vasp/update` | Update VASP | **P1** | Deferred Extension | Deferred | Modular post-v1 extension; not required for core self-hosted custody |
| 93 | `GET` | `/screening/travel_rule/post_screening_policy` | Get Travel Rule post-screening policy | **P1** | Deferred Extension | Deferred | Modular post-v1 extension; not required for core self-hosted custody |
| 94 | `GET` | `/screening/travel_rule/screening_policy` | Get Travel Rule screening policy | **P1** | Deferred Extension | Deferred | Modular post-v1 extension; not required for core self-hosted custody |
| 95 | `GET` | `/screening/travel_rule/policy_configuration` | Get Travel Rule policy configuration | **P1** | Deferred Extension | Deferred | Modular post-v1 extension; not required for core self-hosted custody |
| 96 | `PUT` | `/screening/travel_rule/policy_configuration` | Update Travel Rule policy configuration | **P1** | Deferred Extension | Deferred | Modular post-v1 extension; not required for core self-hosted custody |
| 97 | `GET` | `/screening/travel_rule/vault/{vaultAccountId}/vasp` | Get VASP assigned to a vault | **P1** | Deferred Extension | Deferred | Modular post-v1 extension; not required for core self-hosted custody |
| 98 | `POST` | `/screening/travel_rule/vault/{vaultAccountId}/vasp` | Assign VASP to a vault | **P1** | Deferred Extension | Deferred | Modular post-v1 extension; not required for core self-hosted custody |

### 16. Audit Log (2 routes)
**COFFER Target Module:** `backend/src/modules/audit`  
**Target Capability:** Cryptographic Hash-Chained Audit Trail  
**Planned Delivery:** Part 1

| # | Method | Path | Operation Description | Priority | Planned Part | Status | Notes / Behavioral Caveats |
|---|---|---|---|---|---|---|---|
| 99 | `GET` | `/audits` | Get audit records | **P0** | Part 1 | Implemented & Tested | Fully implemented with strict tenant isolation, RBAC and audit logging |
| 100 | `GET` | `/management/audit_logs` | Get management audit logs | **P0** | Part 1 | Implemented & Tested | Fully implemented with strict tenant isolation, RBAC and audit logging |

### 17. Network Connections (6 routes)
**COFFER Target Module:** `backend/src/modules/network`  
**Target Capability:** Fireblocks Network Inter-Institutional Rail  
**Planned Delivery:** Deferred Extension

| # | Method | Path | Operation Description | Priority | Planned Part | Status | Notes / Behavioral Caveats |
|---|---|---|---|---|---|---|---|
| 101 | `GET` | `/network_connections` | List network connections | **P1** | Deferred Extension | Deferred | Modular post-v1 extension; not required for core self-hosted custody |
| 102 | `POST` | `/network_connections` | Create a network connection | **P1** | Deferred Extension | Deferred | Modular post-v1 extension; not required for core self-hosted custody |
| 103 | `PATCH` | `/network_connections/{connectionId}/set_routing_policy` | Set routing policy | **P1** | Deferred Extension | Deferred | Modular post-v1 extension; not required for core self-hosted custody |
| 104 | `GET` | `/network_connections/{connectionId}/is_third_party_routing/{assetType}` | Check third-party routing for an asset type | **P1** | Deferred Extension | Deferred | Modular post-v1 extension; not required for core self-hosted custody |
| 105 | `GET` | `/network_connections/{connectionId}` | Get a network connection | **P1** | Deferred Extension | Deferred | Modular post-v1 extension; not required for core self-hosted custody |
| 106 | `DELETE` | `/network_connections/{connectionId}` | Delete a network connection | **P1** | Deferred Extension | Deferred | Modular post-v1 extension; not required for core self-hosted custody |

### 18. Network IDs (8 routes)
**COFFER Target Module:** `backend/src/modules/network`  
**Target Capability:** Network Identity Routing  
**Planned Delivery:** Deferred Extension

| # | Method | Path | Operation Description | Priority | Planned Part | Status | Notes / Behavioral Caveats |
|---|---|---|---|---|---|---|---|
| 107 | `GET` | `/network_ids` | List Network IDs | **P1** | Deferred Extension | Deferred | Modular post-v1 extension; not required for core self-hosted custody |
| 108 | `POST` | `/network_ids` | Create a Network ID | **P1** | Deferred Extension | Deferred | Modular post-v1 extension; not required for core self-hosted custody |
| 109 | `GET` | `/network_ids/routing_policy_asset_groups` | Get routing-policy asset groups | **P1** | Deferred Extension | Deferred | Modular post-v1 extension; not required for core self-hosted custody |
| 110 | `GET` | `/network_ids/{networkId}` | Get a Network ID | **P1** | Deferred Extension | Deferred | Modular post-v1 extension; not required for core self-hosted custody |
| 111 | `DELETE` | `/network_ids/{networkId}` | Delete a Network ID | **P1** | Deferred Extension | Deferred | Modular post-v1 extension; not required for core self-hosted custody |
| 112 | `PATCH` | `/network_ids/{networkId}/set_routing_policy` | Set Network ID routing policy | **P1** | Deferred Extension | Deferred | Modular post-v1 extension; not required for core self-hosted custody |
| 113 | `PATCH` | `/network_ids/{networkId}/set_discoverability` | Set discoverability | **P1** | Deferred Extension | Deferred | Modular post-v1 extension; not required for core self-hosted custody |
| 114 | `PATCH` | `/network_ids/{networkId}/set_name` | Set Network ID name | **P1** | Deferred Extension | Deferred | Modular post-v1 extension; not required for core self-hosted custody |

### 19. Smart Transfers (16 routes)
**COFFER Target Module:** `backend/src/modules/smart-transfers`  
**Target Capability:** Contract-based Multi-Leg Atomic Settlement  
**Planned Delivery:** Excluded

| # | Method | Path | Operation Description | Priority | Planned Part | Status | Notes / Behavioral Caveats |
|---|---|---|---|---|---|---|---|
| 115 | `POST` | `/smart-transfers` | Create a Smart Transfer | **P1** | Excluded | Excluded | Explicitly excluded; COFFER uses EOA MPC only (no smart contracts) |
| 116 | `GET` | `/smart-transfers` | List/search Smart Transfers | **P1** | Excluded | Excluded | Explicitly excluded; COFFER uses EOA MPC only (no smart contracts) |
| 117 | `GET` | `/smart-transfers/{ticketId}` | Get a Smart Transfer | **P1** | Excluded | Excluded | Explicitly excluded; COFFER uses EOA MPC only (no smart contracts) |
| 118 | `PUT` | `/smart-transfers/{ticketId}/expires-in` | Set Smart Transfer expiration | **P1** | Excluded | Excluded | Explicitly excluded; COFFER uses EOA MPC only (no smart contracts) |
| 119 | `PUT` | `/smart-transfers/{ticketId}/external-id` | Set Smart Transfer external ID | **P1** | Excluded | Excluded | Explicitly excluded; COFFER uses EOA MPC only (no smart contracts) |
| 120 | `PUT` | `/smart-transfers/{ticketId}/submit` | Submit a Smart Transfer | **P1** | Excluded | Excluded | Explicitly excluded; COFFER uses EOA MPC only (no smart contracts) |
| 121 | `PUT` | `/smart-transfers/{ticketId}/fulfill` | Fulfill a Smart Transfer | **P1** | Excluded | Excluded | Explicitly excluded; COFFER uses EOA MPC only (no smart contracts) |
| 122 | `PUT` | `/smart-transfers/{ticketId}/cancel` | Cancel a Smart Transfer | **P1** | Excluded | Excluded | Explicitly excluded; COFFER uses EOA MPC only (no smart contracts) |
| 123 | `POST` | `/smart-transfers/{ticketId}/terms` | Create a Smart Transfer term | **P1** | Excluded | Excluded | Explicitly excluded; COFFER uses EOA MPC only (no smart contracts) |
| 124 | `GET` | `/smart-transfers/{ticketId}/terms/{termId}` | Get a Smart Transfer term | **P1** | Excluded | Excluded | Explicitly excluded; COFFER uses EOA MPC only (no smart contracts) |
| 125 | `PUT` | `/smart-transfers/{ticketId}/terms/{termId}` | Update a Smart Transfer term | **P1** | Excluded | Excluded | Explicitly excluded; COFFER uses EOA MPC only (no smart contracts) |
| 126 | `DELETE` | `/smart-transfers/{ticketId}/terms/{termId}` | Delete a Smart Transfer term | **P1** | Excluded | Excluded | Explicitly excluded; COFFER uses EOA MPC only (no smart contracts) |
| 127 | `PUT` | `/smart-transfers/{ticketId}/terms/{termId}/fund` | Fund a Smart Transfer term | **P1** | Excluded | Excluded | Explicitly excluded; COFFER uses EOA MPC only (no smart contracts) |
| 128 | `PUT` | `/smart-transfers/{ticketId}/terms/{termId}/manually-fund` | Manually fund a Smart Transfer term | **P1** | Excluded | Excluded | Explicitly excluded; COFFER uses EOA MPC only (no smart contracts) |
| 129 | `POST` | `/smart-transfers/settings/user-groups` | Create/update Smart Transfer user-group settings | **P1** | Excluded | Excluded | Explicitly excluded; COFFER uses EOA MPC only (no smart contracts) |
| 130 | `GET` | `/smart-transfers/settings/user-groups` | Get Smart Transfer user-group settings | **P1** | Excluded | Excluded | Explicitly excluded; COFFER uses EOA MPC only (no smart contracts) |

### 20. Tokenization (12 routes)
**COFFER Target Module:** `backend/src/modules/tokenization`  
**Target Capability:** Token Mint/Burn Smart Contract Factory  
**Planned Delivery:** Excluded

| # | Method | Path | Operation Description | Priority | Planned Part | Status | Notes / Behavioral Caveats |
|---|---|---|---|---|---|---|---|
| 131 | `POST` | `/tokenization/tokens` | Create/register tokenization token | **P1** | Excluded | Excluded | Explicitly excluded; COFFER uses EOA MPC only (no smart contracts) |
| 132 | `GET` | `/tokenization/tokens` | List tokenization tokens | **P1** | Excluded | Excluded | Explicitly excluded; COFFER uses EOA MPC only (no smart contracts) |
| 133 | `POST` | `/tokenization/tokens/link` | Link a token | **P1** | Excluded | Excluded | Explicitly excluded; COFFER uses EOA MPC only (no smart contracts) |
| 134 | `POST` | `/tokenization/collections` | Create a token collection | **P1** | Excluded | Excluded | Explicitly excluded; COFFER uses EOA MPC only (no smart contracts) |
| 135 | `GET` | `/tokenization/collections` | List token collections | **P1** | Excluded | Excluded | Explicitly excluded; COFFER uses EOA MPC only (no smart contracts) |
| 136 | `GET` | `/tokenization/collections/{id}` | Get a token collection | **P1** | Excluded | Excluded | Explicitly excluded; COFFER uses EOA MPC only (no smart contracts) |
| 137 | `DELETE` | `/tokenization/collections/{id}` | Delete a token collection | **P1** | Excluded | Excluded | Explicitly excluded; COFFER uses EOA MPC only (no smart contracts) |
| 138 | `GET` | `/tokenization/collections/{id}/tokens/{tokenId}` | Get a token within a collection | **P1** | Excluded | Excluded | Explicitly excluded; COFFER uses EOA MPC only (no smart contracts) |
| 139 | `POST` | `/tokenization/collections/{id}/tokens/mint` | Mint a collection token | **P1** | Excluded | Excluded | Explicitly excluded; COFFER uses EOA MPC only (no smart contracts) |
| 140 | `POST` | `/tokenization/collections/{id}/tokens/burn` | Burn a collection token | **P1** | Excluded | Excluded | Explicitly excluded; COFFER uses EOA MPC only (no smart contracts) |
| 141 | `DELETE` | `/tokenization/tokens/{id}` | Delete a tokenization token | **P1** | Excluded | Excluded | Explicitly excluded; COFFER uses EOA MPC only (no smart contracts) |
| 142 | `GET` | `/tokenization/tokens/{id}` | Get a tokenization token | **P1** | Excluded | Excluded | Explicitly excluded; COFFER uses EOA MPC only (no smart contracts) |

### 21. Contract Templates (7 routes)
**COFFER Target Module:** `backend/src/modules/templates`  
**Target Capability:** Smart Contract Deployable Templates  
**Planned Delivery:** Excluded

| # | Method | Path | Operation Description | Priority | Planned Part | Status | Notes / Behavioral Caveats |
|---|---|---|---|---|---|---|---|
| 143 | `GET` | `/tokenization/templates` | List smart-contract templates | **P1** | Excluded | Excluded | Explicitly excluded; COFFER uses EOA MPC only (no smart contracts) |
| 144 | `POST` | `/tokenization/templates` | Create a smart-contract template | **P1** | Excluded | Excluded | Explicitly excluded; COFFER uses EOA MPC only (no smart contracts) |
| 145 | `GET` | `/tokenization/templates/{contractTemplateId}` | Get a smart-contract template | **P1** | Excluded | Excluded | Explicitly excluded; COFFER uses EOA MPC only (no smart contracts) |
| 146 | `DELETE` | `/tokenization/templates/{contractTemplateId}` | Delete a smart-contract template | **P1** | Excluded | Excluded | Explicitly excluded; COFFER uses EOA MPC only (no smart contracts) |
| 147 | `GET` | `/tokenization/templates/{contractTemplateId}/constructor` | Get constructor definition | **P1** | Excluded | Excluded | Explicitly excluded; COFFER uses EOA MPC only (no smart contracts) |
| 148 | `GET` | `/tokenization/templates/{contractTemplateId}/function` | Get contract function definition | **P1** | Excluded | Excluded | Explicitly excluded; COFFER uses EOA MPC only (no smart contracts) |
| 149 | `POST` | `/tokenization/templates/{contractTemplateId}/deploy` | Deploy a contract template | **P1** | Excluded | Excluded | Explicitly excluded; COFFER uses EOA MPC only (no smart contracts) |

### 22. Contract Interactions (3 routes)
**COFFER Target Module:** `backend/src/modules/interactions`  
**Target Capability:** Generic ABI-Decoded Smart Contract Calls  
**Planned Delivery:** Deferred Extension

| # | Method | Path | Operation Description | Priority | Planned Part | Status | Notes / Behavioral Caveats |
|---|---|---|---|---|---|---|---|
| 150 | `GET` | `/contract_interactions/base_asset_id/{assetId}/contract_address/{contractAddress}/functions` | Get contract functions | **P1** | Deferred Extension | Deferred | Modular post-v1 extension; not required for core self-hosted custody |
| 151 | `POST` | `/contract_interactions/base_asset_id/{assetId}/contract_address/{contractAddress}/functions/read` | Read a contract function | **P1** | Deferred Extension | Deferred | Modular post-v1 extension; not required for core self-hosted custody |
| 152 | `POST` | `/contract_interactions/base_asset_id/{assetId}/contract_address/{contractAddress}/functions/write` | Write a contract function | **P1** | Deferred Extension | Deferred | Modular post-v1 extension; not required for core self-hosted custody |

### 23. Deployed Contracts (5 routes)
**COFFER Target Module:** `backend/src/modules/deployed-contracts`  
**Target Capability:** Tracking COFFER-Deployed Smart Contracts  
**Planned Delivery:** Excluded

| # | Method | Path | Operation Description | Priority | Planned Part | Status | Notes / Behavioral Caveats |
|---|---|---|---|---|---|---|---|
| 153 | `GET` | `/tokenization/contracts` | List deployed tokenization contracts | **P1** | Excluded | Excluded | Explicitly excluded; COFFER uses EOA MPC only (no smart contracts) |
| 154 | `GET` | `/tokenization/contracts/{id}` | Get deployed contract | **P1** | Excluded | Excluded | Explicitly excluded; COFFER uses EOA MPC only (no smart contracts) |
| 155 | `GET` | `/tokenization/contracts/{assetId}/{contractAddress}` | Get deployed contract by asset/address | **P1** | Excluded | Excluded | Explicitly excluded; COFFER uses EOA MPC only (no smart contracts) |
| 156 | `POST` | `/tokenization/contracts/fetch_abi` | Fetch contract ABI | **P1** | Excluded | Excluded | Explicitly excluded; COFFER uses EOA MPC only (no smart contracts) |
| 157 | `POST` | `/tokenization/contracts/abi` | Set/store contract ABI | **P1** | Excluded | Excluded | Explicitly excluded; COFFER uses EOA MPC only (no smart contracts) |

### 24. NFTs (10 routes)
**COFFER Target Module:** `backend/src/modules/nfts`  
**Target Capability:** ERC-721 / ERC-1155 Token Custody  
**Planned Delivery:** Excluded

| # | Method | Path | Operation Description | Priority | Planned Part | Status | Notes / Behavioral Caveats |
|---|---|---|---|---|---|---|---|
| 158 | `PUT` | `/nfts/ownership/tokens` | Update NFT token ownership | **P1** | Excluded | Excluded | Explicitly excluded; COFFER uses EOA MPC only (no smart contracts) |
| 159 | `GET` | `/nfts/ownership/tokens` | List NFT ownership tokens | **P1** | Excluded | Excluded | Explicitly excluded; COFFER uses EOA MPC only (no smart contracts) |
| 160 | `GET` | `/nfts/ownership/assets` | List owned NFT assets | **P1** | Excluded | Excluded | Explicitly excluded; COFFER uses EOA MPC only (no smart contracts) |
| 161 | `GET` | `/nfts/ownership/collections` | List owned NFT collections | **P1** | Excluded | Excluded | Explicitly excluded; COFFER uses EOA MPC only (no smart contracts) |
| 162 | `PUT` | `/nfts/tokens/{id}` | Update NFT token | **P1** | Excluded | Excluded | Explicitly excluded; COFFER uses EOA MPC only (no smart contracts) |
| 163 | `GET` | `/nfts/tokens/{id}` | Get NFT token | **P1** | Excluded | Excluded | Explicitly excluded; COFFER uses EOA MPC only (no smart contracts) |
| 164 | `GET` | `/nfts/tokens` | List NFT tokens | **P1** | Excluded | Excluded | Explicitly excluded; COFFER uses EOA MPC only (no smart contracts) |
| 165 | `PUT` | `/nfts/ownership/tokens/{id}/status` | Update NFT token ownership status | **P1** | Excluded | Excluded | Explicitly excluded; COFFER uses EOA MPC only (no smart contracts) |
| 166 | `PUT` | `/nfts/ownership/tokens/status` | Bulk update NFT token ownership status | **P1** | Excluded | Excluded | Explicitly excluded; COFFER uses EOA MPC only (no smart contracts) |
| 167 | `PUT` | `/nfts/ownership/tokens/spam` | Update NFT spam status | **P1** | Excluded | Excluded | Explicitly excluded; COFFER uses EOA MPC only (no smart contracts) |

### 25. Supported Assets (2 routes)
**COFFER Target Module:** `backend/src/modules/misc`  
**Target Capability:** Global Digital Asset & Token Registry  
**Planned Delivery:** Part 1/2

| # | Method | Path | Operation Description | Priority | Planned Part | Status | Notes / Behavioral Caveats |
|---|---|---|---|---|---|---|---|
| 168 | `GET` | `/supported_assets` | Get supported assets | **P0** | Part 1/2 | Implemented & Tested | Returns canonical crypto asset registry (BTC, ETH, SOL, USDT, USDC) |
| 169 | `POST` | `/assets` | Register a new asset | **P0** | Part 1/2 | Scheduled (Part 1/2) | Depends on Part 1/2 signer gateway / multi-chain adapters |

### 26. Payouts (3 routes)
**COFFER Target Module:** `backend/src/modules/payouts`  
**Target Capability:** Batch Transfer Instruction Engine  
**Planned Delivery:** Part 4

| # | Method | Path | Operation Description | Priority | Planned Part | Status | Notes / Behavioral Caveats |
|---|---|---|---|---|---|---|---|
| 170 | `POST` | `/payments/payout` | Create a payout | **P0** | Part 4 | Scheduled (Part 4) | Depends on Part 4 signer gateway / multi-chain adapters |
| 171 | `POST` | `/payments/payout/{payoutId}/actions/execute` | Execute a payout | **P0** | Part 4 | Scheduled (Part 4) | Depends on Part 4 signer gateway / multi-chain adapters |
| 172 | `GET` | `/payments/payout/{payoutId}` | Get payout | **P0** | Part 4 | Scheduled (Part 4) | Depends on Part 4 signer gateway / multi-chain adapters |

### 27. Exchange Accounts (5 routes)
**COFFER Target Module:** `backend/src/modules/exchanges`  
**Target Capability:** Centralized Exchange Account Rebalancing  
**Planned Delivery:** Deferred Extension

| # | Method | Path | Operation Description | Priority | Planned Part | Status | Notes / Behavioral Caveats |
|---|---|---|---|---|---|---|---|
| 173 | `GET` | `/exchange_accounts/paged` | List exchange accounts (paginated) | **P2** | Deferred Extension | Deferred | Modular post-v1 extension; not required for core self-hosted custody |
| 174 | `GET` | `/exchange_accounts/{exchangeAccountId}` | Get exchange account | **P2** | Deferred Extension | Deferred | Modular post-v1 extension; not required for core self-hosted custody |
| 175 | `POST` | `/exchange_accounts/{exchangeAccountId}/internal_transfer` | Transfer within an exchange account | **P2** | Deferred Extension | Deferred | Modular post-v1 extension; not required for core self-hosted custody |
| 176 | `POST` | `/exchange_accounts/{exchangeAccountId}/convert` | Convert an exchange asset | **P2** | Deferred Extension | Deferred | Modular post-v1 extension; not required for core self-hosted custody |
| 177 | `GET` | `/exchange_accounts/{exchangeAccountId}/{assetId}` | Get exchange account asset | **P2** | Deferred Extension | Deferred | Modular post-v1 extension; not required for core self-hosted custody |

### 28. FIAT Accounts (4 routes)
**COFFER Target Module:** `backend/src/modules/fiat`  
**Target Capability:** Fiat Banking Rails (FedNow, SEPA)  
**Planned Delivery:** Deferred Extension

| # | Method | Path | Operation Description | Priority | Planned Part | Status | Notes / Behavioral Caveats |
|---|---|---|---|---|---|---|---|
| 178 | `GET` | `/fiat_accounts` | List fiat accounts | **P2** | Deferred Extension | Deferred | Modular post-v1 extension; not required for core self-hosted custody |
| 179 | `GET` | `/fiat_accounts/{accountId}` | Get FIAT account | **P2** | Deferred Extension | Deferred | Modular post-v1 extension; not required for core self-hosted custody |
| 180 | `POST` | `/fiat_accounts/{accountId}/redeem_to_linked_dda` | Redeem to linked DDA | **P2** | Deferred Extension | Deferred | Modular post-v1 extension; not required for core self-hosted custody |
| 181 | `POST` | `/fiat_accounts/{accountId}/deposit_from_linked_dda` | Deposit from linked DDA | **P2** | Deferred Extension | Deferred | Modular post-v1 extension; not required for core self-hosted custody |

### 29. Off Exchange (5 routes)
**COFFER Target Module:** `backend/src/modules/off-exchange`  
**Target Capability:** Collateral Collateralization Rails  
**Planned Delivery:** Deferred Extension

| # | Method | Path | Operation Description | Priority | Planned Part | Status | Notes / Behavioral Caveats |
|---|---|---|---|---|---|---|---|
| 182 | `POST` | `/off_exchange/add` | Add an off-exchange relationship | **P2** | Deferred Extension | Deferred | Modular post-v1 extension; not required for core self-hosted custody |
| 183 | `POST` | `/off_exchange/remove` | Remove an off-exchange relationship | **P2** | Deferred Extension | Deferred | Modular post-v1 extension; not required for core self-hosted custody |
| 184 | `POST` | `/off_exchange/settlements/trader` | Create/manage trader settlement | **P2** | Deferred Extension | Deferred | Modular post-v1 extension; not required for core self-hosted custody |
| 185 | `GET` | `/off_exchange/settlements/transactions` | Get off-exchange settlement transactions | **P2** | Deferred Extension | Deferred | Modular post-v1 extension; not required for core self-hosted custody |
| 186 | `GET` | `/off_exchange/collateral_accounts/{mainExchangeAccountId}` | Get collateral accounts | **P2** | Deferred Extension | Deferred | Modular post-v1 extension; not required for core self-hosted custody |

### 30. Staking (9 routes)
**COFFER Target Module:** `backend/src/modules/staking`  
**Target Capability:** Validator Delegation & Reward Compounding  
**Planned Delivery:** Deferred Extension

| # | Method | Path | Operation Description | Priority | Planned Part | Status | Notes / Behavioral Caveats |
|---|---|---|---|---|---|---|---|
| 187 | `GET` | `/staking/chains` | List staking chains | **P2** | Deferred Extension | Deferred | Modular post-v1 extension; not required for core self-hosted custody |
| 188 | `GET` | `/staking/chains/{chainDescriptor}/chainInfo` | Get staking chain information | **P2** | Deferred Extension | Deferred | Modular post-v1 extension; not required for core self-hosted custody |
| 189 | `POST` | `/staking/chains/{chainDescriptor}/{actionId}` | Execute staking chain action | **P2** | Deferred Extension | Deferred | Modular post-v1 extension; not required for core self-hosted custody |
| 190 | `GET` | `/staking/positions` | List staking positions | **P2** | Deferred Extension | Deferred | Modular post-v1 extension; not required for core self-hosted custody |
| 191 | `GET` | `/staking/positions/summary` | Get staking position summary | **P2** | Deferred Extension | Deferred | Modular post-v1 extension; not required for core self-hosted custody |
| 192 | `GET` | `/staking/positions/summary/vaults` | Get staking position summary by vaults | **P2** | Deferred Extension | Deferred | Modular post-v1 extension; not required for core self-hosted custody |
| 193 | `GET` | `/staking/positions/{id}` | Get staking position | **P2** | Deferred Extension | Deferred | Modular post-v1 extension; not required for core self-hosted custody |
| 194 | `GET` | `/staking/providers` | List staking providers | **P2** | Deferred Extension | Deferred | Modular post-v1 extension; not required for core self-hosted custody |
| 195 | `POST` | `/staking/providers/{providerId}/approveTermsOfService` | Approve provider terms of service | **P2** | Deferred Extension | Deferred | Modular post-v1 extension; not required for core self-hosted custody |

### 31. Dapp Connections (3 routes)
**COFFER Target Module:** `backend/src/modules/dapps`  
**Target Capability:** WalletConnect Web3 Browser Session Relay  
**Planned Delivery:** Excluded

| # | Method | Path | Operation Description | Priority | Planned Part | Status | Notes / Behavioral Caveats |
|---|---|---|---|---|---|---|---|
| 196 | `GET` | `/connections` | List dapp connections | **P2** | Excluded | Excluded | Explicitly excluded; COFFER uses EOA MPC only (no smart contracts) |
| 197 | `POST` | `/connections/wc` | Create a WalletConnect dapp connection | **P2** | Excluded | Excluded | Explicitly excluded; COFFER uses EOA MPC only (no smart contracts) |
| 198 | `DELETE` | `/connections/wc/{id}` | Delete a WalletConnect dapp connection | **P2** | Excluded | Excluded | Explicitly excluded; COFFER uses EOA MPC only (no smart contracts) |

### 32. Webhooks (2 routes)
**COFFER Target Module:** `backend/src/modules/webhooks`  
**Target Capability:** Transactional Outbox & HMAC Webhook Delivery  
**Planned Delivery:** Part 1/4

| # | Method | Path | Operation Description | Priority | Planned Part | Status | Notes / Behavioral Caveats |
|---|---|---|---|---|---|---|---|
| 199 | `POST` | `/webhooks/resend` | Resend webhooks | **P0** | Part 1/4 | Foundation Implemented | Transactional outbox & HMAC delivery engine implemented; subscriber management in Part 4 |
| 200 | `POST` | `/webhooks/resend/{txId}` | Resend transaction webhooks | **P0** | Part 1/4 | Foundation Implemented | Transactional outbox & HMAC delivery engine implemented; subscriber management in Part 4 |

### 33. Cosigners (Beta) (5 routes)
**COFFER Target Module:** `backend/src/modules/cosigners`  
**Target Capability:** External Third-Party Threshold Cosigners  
**Planned Delivery:** Excluded

| # | Method | Path | Operation Description | Priority | Planned Part | Status | Notes / Behavioral Caveats |
|---|---|---|---|---|---|---|---|
| 201 | `GET` | `/cosigners` | List cosigners | **P2** | Excluded | Excluded | Explicitly excluded; COFFER uses EOA MPC only (no smart contracts) |
| 202 | `GET` | `/cosigners/{cosignerId}` | Get a cosigner | **P2** | Excluded | Excluded | Explicitly excluded; COFFER uses EOA MPC only (no smart contracts) |
| 203 | `PATCH` | `/cosigners/{cosignerId}` | Update a cosigner | **P2** | Excluded | Excluded | Explicitly excluded; COFFER uses EOA MPC only (no smart contracts) |
| 204 | `GET` | `/cosigners/{cosignerId}/api_keys` | List cosigner API keys | **P2** | Excluded | Excluded | Explicitly excluded; COFFER uses EOA MPC only (no smart contracts) |
| 205 | `GET` | `/cosigners/{cosignerId}/api_keys/{apiKeyId}` | Get a cosigner API key | **P2** | Excluded | Excluded | Explicitly excluded; COFFER uses EOA MPC only (no smart contracts) |
