# MPCIUM Cryptographic & Operational Capability Matrix

**Document ID:** COFFER-MPC-MATRIX-01  
**Target Repository:** `https://github.com/fystack/mpcium.git`  
**Commit SHA:** `86cebd8d56646aa3a52de063dba5ade3e9c2bb30`  
**Go Runtime:** `go1.27.4 linux/amd64`  
**Verification Date:** 11 November 2026  
**Status:** Verified against source code and live executable tests.

---

## 1. Verified Capability Inventory

| Capability | Upstream Claim | Source Location / Symbol | Executable Proof | COFFER Custody Status |
| :--- | :--- | :--- | :--- | :--- |
| **ECDSA secp256k1 DKG** | Threshold DKG producing secp256k1 public key | `pkg/types/key.go`<br>`pkg/client/client.go:CreateWallet`<br>`tss-lib/ecdsa/keygen` | **VERIFIED:** DKG triggered across 3 live nodes. Returned uncompressed 65-byte public key `04f7528...` | **SUPPORTED & ACTIVE** |
| **ECDSA secp256k1 Signing** | 2-of-3 threshold signing with recovery ID | `pkg/types/sign.go:SignTxMessage`<br>`pkg/client/client.go:SignTransaction`<br>`tss-lib/ecdsa/signing` | **VERIFIED:** Digest `0x1122...` signed. Returned valid `r, s, v`. Recovered address matches `publicKeyToAddress` (viem). | **SUPPORTED & ACTIVE** |
| **EdDSA Ed25519 DKG** | Threshold DKG producing Ed25519 public key | `pkg/types/key.go`<br>`pkg/client/client.go:CreateWallet`<br>`tss-lib/eddsa/keygen` | **VERIFIED:** Returned 32-byte public key `17a80631dad60daa0a20e08e32e29a07009126da800cf528925b4c4731121060` | **SUPPORTED & ACTIVE** |
| **EdDSA Ed25519 Signing** | 2-of-3 threshold EdDSA signing | `pkg/types/sign.go`<br>`pkg/client/client.go:SignTransaction`<br>`tss-lib/eddsa/signing` | **VERIFIED:** Message signed. Verified via `@noble/ed25519.verifyAsync` returning `true`. | **SUPPORTED & ACTIVE** |
| **Public-Key Format** | Standard uncompressed / raw hex | `cmd/coffer-gateway/main.go` | **VERIFIED:** ECDSA formatted as 65-byte uncompressed (`04...`); Ed25519 as 32-byte raw hex. | **SUPPORTED & ACTIVE** |
| **HD Derivation / Chain Code** | BIP-32/44 child key derivation via shared chain code | `.chain_code`<br>`pkg/config/config.go` | **CONDITIONAL / GATED:** Chain code file present. Gated until reproducible multi-node derivation vector is certified. | **GATED (Per-key strategy active)** |
| **Keygen Result Routing** | Results routed to initiating client via NATS | `pkg/event/keygen.go`<br>`pkg/client/client.go:OnWalletCreationResult` | **VERIFIED:** Channel correlation on `WalletID` delivered synchronously to `coffer-gateway`. | **SUPPORTED & ACTIVE** |
| **Sign Result Routing** | Signing results routed via NATS by transaction ID | `pkg/event/sign.go`<br>`pkg/client/client.go:OnSignResult` | **VERIFIED:** Channel correlation on `TxID` delivered cleanly without cross-talk. | **SUPPORTED & ACTIVE** |
| **Client Authentication** | Event initiator signed with Ed25519 identity | `event_initiator.key`<br>`pkg/client/signer.go:NewLocalSigner` | **VERIFIED:** Signer authenticates events to NATS cluster. Local key permissions restricted. | **SUPPORTED & ACTIVE** |
| **Authorizer Feature** | Independent authorizer signatures on events | `pkg/types/authorizer.go` | **INSPECTED:** Feature optional (disabled by default in config). COFFER enforces transaction-bound grants. | **RESERVED** |
| **Node Identity & Peer Discovery** | Consul discovery and static peer JSON | `peers.json`<br>`pkg/registry/consul.go` | **VERIFIED:** Consul leader at `localhost:8500`. All 3 nodes report `all_peers_ready: true`. | **SUPPORTED & ACTIVE** |
| **State Persistence** | Node-local Badger KV database | `node0/data`, `node1/data`, `node2/data` | **VERIFIED:** Nodes restart and maintain key shares without share leakage. | **SUPPORTED & ACTIVE** |
| **Dynamic Resharing** | Dynamic group resharing protocol | `tss-lib/resharing` | **UNVERIFIED IN PRODUCTION:** Per specification, resharing is disabled in production custody path. | **DISABLED BY POLICY** |

---

## 2. Infrastructure Deployment Topology

- **Node 0:** PID `38443` — HTTP Health `http://localhost:8001/health`
- **Node 1:** PID `38446` — HTTP Health `http://localhost:8002/health`
- **Node 2:** PID `38449` — HTTP Health `http://localhost:8003/health`
- **NATS Server:** `nats://localhost:4222` (v2.15.2) — HTTP Monitoring `http://localhost:8222`
- **Consul Agent:** `http://localhost:8500` (v1.15.4)
- **COFFER Signer Gateway Bridge:** PID `38893` — HTTP `http://localhost:50051`

---

## 3. Cryptographic Proof Artifacts

### ECDSA Secp256k1 Proof
- **Key Reference (Wallet ID):** `5878a9b4-4866-40da-b76d-94b69f9917cf`
- **Uncompressed Public Key:** `04f75287754d4d009d7763db5a9f54db94f84e2903045d177ae623f16b1353892c7292889bd4e676389abbd8c679706434cbf39296b5f65627a930485e7f2af539`
- **Derived EVM Address:** `0xd0d2c1028Bb97329624e7C9A1B3c2c4A8849E8B5`
- **Test Message Digest:** `0x1122334455667788990011223344556677889900112233445566778899001122`
- **Threshold Signature:**
  - `r`: `0x3c096ad9dcab0f92be7e6c20d2945c4e39b6038821383b0baa59e9de237e254c`
  - `s`: `0x4cab344e61dff57231f604a0a46fed371c69b6e2714e1926915124da9052ac0d`
  - `v`: `28` (Recovery ID: 1)
- **Independent Verification:** `viem.recoverAddress({ hash, signature })` strictly matches `expectedAddress`.

### EdDSA Ed25519 Proof
- **Raw Public Key:** `17a80631dad60daa0a20e08e32e29a07009126da800cf528925b4c4731121060`
- **Message:** `COFFER_SOLANA_TEST_MESSAGE_2026`
- **Signature:** `0xb627275c51c3da7a43c294b25326d562a46efe9568342bc0e4583cf03ce5332f5eb0e291aa7cedfa27c50d731df97d1790b30ce85ee8d3667827fca7ef14b409`
- **Independent Verification:** `@noble/ed25519.verifyAsync` evaluated to `true`.

