/**
 * @file grantValidator.js
 * @description Verifies the Policy Engine's Ed25519-signed authorization grant.
 * Nodes/Gateway refuse to load key shares or sign if grant verification fails.
 */

import * as ed from '@noble/ed25519';

export class AuthorizationGrantValidator {
  /**
   * @param {string} policyEnginePublicKeyHex - Hex-encoded Ed25519 public key of COFFER Policy Engine
   */
  constructor(policyEnginePublicKeyHex) {
    if (!policyEnginePublicKeyHex) {
      throw new Error('policyEnginePublicKeyHex is required');
    }
    this.policyEnginePublicKeyHex = policyEnginePublicKeyHex;
  }

  /**
   * Computes the canonical message digest of an authorization grant.
   * @param {object} grant
   * @returns {Uint8Array}
   */
  computeGrantDigest(grant) {
    const canonicalPayload = JSON.stringify({
      grantId: grant.grantId,
      tenantId: grant.tenantId,
      walletId: grant.walletId,
      keyReferenceId: grant.keyReferenceId,
      chainKey: grant.chainKey,
      intentId: grant.intentId,
      policyVersion: grant.policyVersion,
      signingDigest: grant.signingDigest.toLowerCase(),
      allowedQuorum: [...grant.allowedQuorum].sort(),
      threshold: grant.threshold,
      expiresAt: grant.expiresAt,
    });

    const encoder = new TextEncoder();
    return encoder.encode(canonicalPayload);
  }

  /**
   * Validates grant signature, expiry, and digest binding.
   * @param {object} grant - Authorization grant payload
   * @param {string} expectedDigestHex - The exact digest to be signed
   * @returns {Promise<{ valid: boolean, error?: string }>}
   */
  async validate(grant, expectedDigestHex) {
    if (!grant || !grant.policySignature) {
      return { valid: false, error: 'MISSING_GRANT_OR_SIGNATURE' };
    }

    // 1. Check TTL Expiration
    const nowEpoch = Math.floor(Date.now() / 1000);
    if (nowEpoch >= grant.expiresAt) {
      return { valid: false, error: 'GRANT_EXPIRED' };
    }

    // 2. Check Digest Binding
    if (grant.signingDigest.toLowerCase() !== expectedDigestHex.toLowerCase()) {
      return { valid: false, error: 'DIGEST_MISMATCH' };
    }

    // 3. Verify Ed25519 Signature
    try {
      const grantBytes = this.computeGrantDigest(grant);
      const sigBytes = Buffer.from(grant.policySignature, 'hex');
      const pubKeyBytes = Buffer.from(this.policyEnginePublicKeyHex, 'hex');

      const isValidSig = await ed.verifyAsync(sigBytes, grantBytes, pubKeyBytes);
      if (!isValidSig) {
        return { valid: false, error: 'INVALID_POLICY_SIGNATURE' };
      }

      return { valid: true };
    } catch (err) {
      return { valid: false, error: `VERIFICATION_EXCEPTION: ${err.message}` };
    }
  }
}

