# COFFER: MPCIUM External Cluster Integration Guide

## 1. Architectural Separation of Concerns

COFFER deliberately does **not** implement any internal threshold cryptography. All round coordinators, polynomial secret sharing, zero-knowledge proofs, Paillier homomorphic encryption, and P2P communication loops belong strictly to the external **MPCIUM** cluster.

| Responsibility | Handled By | Implementation Location |
| :--- | :--- | :--- |
| Distributed Key Generation (DKG) | MPCIUM | External C++/Go/Rust Daemon (`/v1/mpc/keygen`) |
| Threshold Signing Math (2-of-3) | MPCIUM | External Daemon (`/v1/mpc/sign`) |
| Key Share Storage | MPCIUM | Badger KV v4 encrypted share store |
| P2P Node Messaging | MPCIUM | Mutual-TLS + Ephemeral NATS |
| Key Authorization Grants | COFFER | `backend/src/mpcium/grantValidator.js` |
| Pre-Broadcast Verification | COFFER | `backend/src/chain-adapters/*.js` |
| RPC Submission & Chain State | COFFER | `backend/src/worker/txStateMachine.js` |

---

## 2. Authorization Grant Protocol

MPCIUM nodes must never sign a transaction digest unless accompanied by a cryptographically signed Authorization Grant issued by the COFFER Policy Engine.

### Grant Attributes
```json
{
  "cofferKeyId": "key-uuid-9876",
  "mpciumKeyId": "mpcium-secp-1234",
  "chainKey": "ETH_SEPOLIA",
  "signingDigest": "0x5a1f...",
  "signingAlgorithm": "ECDSA_SECP256K1",
  "approvalReference": "quorum-met-tx-456",
  "policyVersion": 1,
  "nonce": "a7b8c9d0e1f2...",
  "issuedAt": 1794406000000,
  "expiresAt": 1794406300000
}
```

### Security Guarantees
1. **Digest Binding**: The grant is mathematically tied to the exact 32-byte hash of the serialized transaction.
2. **Key ID Binding**: The grant specifies the target MPCIUM key identifier; signers cannot be tricked into using an alternate key.
3. **Replay Protection**: Every grant includes a 16-byte random nonce. Once consumed, the nonce is stored in Redis/memory and any subsequent request with the same nonce is rejected immediately.
4. **Time-to-Live (TTL)**: Grants expire after 5 minutes (300,000 ms).
5. **Ed25519 Signature**: Signed by the offline Policy Engine private key and verified by the Signer Gateway before MPC execution.

