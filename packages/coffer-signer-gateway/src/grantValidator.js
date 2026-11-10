/**
 * @file grantValidator.js
 * @description Comprehensive Authorization Grant Verifier for COFFER Signer Gateway.
 * Strictly binds COFFER Key ID, MPCIUM Key ID, Chain/Network, Digest, Algorithm,
 * Approvals, Policy Version, and Nonce with zero-replay tolerance.
 */

import crypto from 'node:crypto';
import * as ed from '@noble/ed25519';

export class AuthorizationGrantValidator {
  /**
   * @param {object} config
   * @param {string} config.policyEnginePublicKeyHex - Ed25519 public key of the Policy Engine
   * @param {Set<string>} [config.consumedNonces] - Nonce registry to prevent grant reuse
   */
  constructor({ policyEnginePublicKeyHex, consumedNonces = new Set() }) {
    if (!policyEnginePublicKeyHex) {
      throw new Error('policyEnginePublicKeyHex is required');
    }
    this.policyEnginePublicKeyHex = policyEnginePublicKeyHex;
    this.consumedNonces = consumedNonces;
  }

  /**
   * Computes the canonical message digest for an authorization grant.
   * @param {object} grant
   * @returns {Uint8Array}
   */
  computeGrantDigest(grant) {
    const canonicalPayload = JSON.stringify({
      grantId: grant.grantId,
      tenantId: grant.tenantId,
      cofferKeyId: grant.cofferKeyId,
      mpciumKeyId: grant.mpciumKeyId || null,
      chainKey: grant.chainKey,
      signingAlgorithm: grant.signingAlgorithm, // 'ECDSA_SECP256K1' | 'EDDSA_ED25519'
      intentId: grant.intentId,
      policyVersion: grant.policyVersion,
      approvalReference: [...(grant.approvalReference || [])].sort(),
      signingDigest: grant.signingDigest.toLowerCase(),
      allowedQuorum: [...(grant.allowedQuorum || [])].sort(),
      threshold: grant.threshold,
      nonce: grant.nonce,
      expiresAt: grant.expiresAt,
    });

    return new TextEncoder().encode(canonicalPayload);
  }

  /**
   * Validates grant signature, expiration, algorithm, digest binding, and one-time nonce usage.
   * @param {object} grant - Authorization grant payload
   * @param {object} expectedParams
   * @param {string} expectedParams.digestHex - Exact 32-byte digest to be signed
   * @param {string} expectedParams.cofferKeyId - Expected COFFER Key Reference
   * @param {string} expectedParams.chainKey - Expected chain identifier
   * @returns {Promise<{ valid: boolean, error?: string }>}
   */
  async validate(grant, { digestHex, cofferKeyId, chainKey }) {
    if (!grant || !grant.policySignature) {
      return { valid: false, error: 'MISSING_GRANT_OR_SIGNATURE' };
    }

    // 1. One-time Nonce Check (Zero-Replay Tolerance)
    if (!grant.nonce) {
      return { valid: false, error: 'MISSING_NONCE' };
    }
    const nonceKey = `${grant.tenantId}:${grant.nonce}`;
    if (this.consumedNonces.has(nonceKey)) {
      return { valid: false, error: 'AUTHORIZATION_GRANT_ALREADY_CONSUMED' };
    }

    // 2. Expiration Check (Default TTL <= 30 seconds)
    const nowEpoch = Math.floor(Date.now() / 1000);
    if (nowEpoch >= grant.expiresAt) {
      return { valid: false, error: 'GRANT_EXPIRED' };
    }

    // 3. Key Reference & Chain Binding
    if (grant.cofferKeyId !== cofferKeyId) {
      return { valid: false, error: 'COFFER_KEY_ID_MISMATCH' };
    }
    if (grant.chainKey !== chainKey) {
      return { valid: false, error: 'CHAIN_KEY_MISMATCH' };
    }

    // 4. Digest Binding
    if (grant.signingDigest.toLowerCase() !== digestHex.toLowerCase()) {
      return { valid: false, error: 'DIGEST_MISMATCH' };
    }

    // 5. Algorithm Verification
    if (!['ECDSA_SECP256K1', 'EDDSA_ED25519'].includes(grant.signingAlgorithm)) {
      return { valid: false, error: 'UNSUPPORTED_SIGNING_ALGORITHM' };
    }

    // 6. Cryptographic Policy Signature Check (Ed25519)
    try {
      const grantBytes = this.computeGrantDigest(grant);
      const sigBytes = Buffer.from(grant.policySignature, 'hex');
      const pubKeyBytes = Buffer.from(this.policyEnginePublicKeyHex, 'hex');

      const isValidSig = await ed.verifyAsync(sigBytes, grantBytes, pubKeyBytes);
      if (!isValidSig) {
        return { valid: false, error: 'INVALID_POLICY_ENGINE_SIGNATURE' };
      }

      // Mark nonce as consumed upon successful verification
      this.consumedNonces.add(nonceKey);

      return { valid: true };
    } catch (err) {
      return { valid: false, error: `VERIFICATION_EXCEPTION: ${err.message}` };
    }
  }
}
