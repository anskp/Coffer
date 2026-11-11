# COFFER: Policy Engine & Security Invariants

## 1. Transaction Authorization Policy (TAP)

The TAP engine enforces institutional governance before any transaction digest can be dispatched to MPC signers:

1. **Amount Threshold Rule**: Transactions exceeding defined USD thresholds (e.g. > $10,000) automatically transition to `PENDING_APPROVAL`, requiring an institutional 2-of-N dual-control quorum.
2. **Destination Allowlist Rule**: Transactions transferring to unwhitelisted external addresses trigger mandatory quorum approval.
3. **Asset & Velocity Controls**: Enforces daily spending limits per vault.

---

## 2. Cryptographic Pre-Broadcast Verification

Before broadcasting any transaction to public RPC nodes, COFFER executes a mandatory local pre-broadcast sanity check:

```javascript
// EVM Pre-Broadcast Verification
const recoveredAddress = await recoverAddress({
  hash: signingDigest,
  signature: { r, s, yParity }
});

if (recoveredAddress.toLowerCase() !== expectedSourceAddress.toLowerCase()) {
  // HALT BROADCAST IMMEDIATELY!
  throw new SecurityAlert('Signature recovery does not match source vault address');
}
```

This guarantees that even in the event of an MPC round collision, corrupted transport, or rogue signer node, no invalid or malformed transaction can ever be broadcast to the blockchain.

---

## 3. Cryptographic Tamper-Evident Audit Trail

All governance, policy changes, and transaction state changes are appended to the `AuditEvent` ledger with cryptographic hash chaining:

$$H_i = \text{SHA-256}(H_{i-1} \parallel \text{EventType} \parallel \text{EntityID} \parallel \text{Timestamp} \parallel \text{Payload})$$

If an attacker modifies a past audit record or database entry, the hash chain breaks across all subsequent records, immediately alerting auditors.

