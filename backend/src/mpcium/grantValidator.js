/**
 * @file mpcium/grantValidator.js
 * @description Ed25519 Authorization Grant Generator and Verifier.
 * Binds transaction digest, MPCIUM key ID, policy approvals, and one-time nonce.
 */

import crypto from 'node:crypto';
import * as ed from '@noble/ed25519';
import { config } from '../config/index.js';

// Ensure crypto is available for @noble/ed25519 in modern Node
if (!ed.etc.sha512Sync) {
  ed.etc.sha512Sync = (...messages) => {
    const hash = crypto.createHash('sha512');
    for (const msg of messages) {
      hash.update(msg);
    }
    return new Uint8Array(hash.digest());
  };
}

// In-memory nonce cache for replay prevention with automatic expiration
const usedNonces = new Map();

function cleanExpiredNonces() {
  const now = Date.now();
  for (const [nonce, expiresAt] of usedNonces.entries()) {
    if (expiresAt < now) {
      usedNonces.delete(nonce);
    }
  }
}

// Clean up expired nonces periodically
setInterval(cleanExpiredNonces, 60000).unref();

export class AuthorizationGrantError extends Error {
  constructor(message, code = 40300) {
    super(message);
    this.name = 'AuthorizationGrantError';
    this.code = code;
  }
}

export const grantValidator = {
  /**
   * Generates a signed Authorization Grant for MPC signing.
   * @param {Object} params
   * @param {string} params.cofferKeyId - COFFER internal key reference UUID
   * @param {string} params.mpciumKeyId - External MPCIUM key ID
   * @param {string} params.chainKey - e.g. 'ETH_SEPOLIA', 'BTC_TESTNET', 'SOL_DEVNET'
   * @param {string} params.signingDigest - Hex 32-byte digest to sign
   * @param {string} params.signingAlgorithm - 'ECDSA_SECP256K1' or 'EDDSA_ED25519'
   * @param {string} params.approvalReference - ID of the approved TAP policy rule / approval
   * @param {number} params.policyVersion - Policy version number
   * @param {number} [params.ttlMs=300000] - Expiration window (default 5 minutes)
   */
  async createGrant({
    cofferKeyId,
    mpciumKeyId,
    chainKey,
    signingDigest,
    signingAlgorithm = 'ECDSA_SECP256K1',
    approvalReference,
    policyVersion = 1,
    ttlMs = 300000,
  }) {
    if (!cofferKeyId || !signingDigest || !approvalReference) {
      throw new AuthorizationGrantError('Missing mandatory grant binding attributes');
    }

    const nonce = crypto.randomBytes(16).toString('hex');
    const issuedAt = Date.now();
    const expiresAt = issuedAt + ttlMs;

    const payload = {
      cofferKeyId,
      mpciumKeyId: mpciumKeyId || cofferKeyId,
      chainKey,
      signingDigest: signingDigest.toLowerCase(),
      signingAlgorithm,
      approvalReference,
      policyVersion,
      nonce,
      issuedAt,
      expiresAt,
    };

    const canonicalJson = JSON.stringify(payload, Object.keys(payload).sort());
    const canonicalHash = crypto.createHash('sha256').update(canonicalJson).digest();

    // Sign canonical digest using Policy Engine Ed25519 private key
    const signature = crypto.sign(null, canonicalHash, config.policyEngine.privateKey).toString('hex');

    return {
      payload,
      signature,
      rawToken: Buffer.from(JSON.stringify({ payload, signature })).toString('base64url'),
    };
  },

  /**
   * Validates an Authorization Grant before passing execution to MPCIUM.
   * Enforces: signature validity, expiry, digest match, key match, and replay prevention.
   */
  async verifyGrant(grantToken, expectedDigest, expectedKeyId) {
    if (!grantToken) {
      throw new AuthorizationGrantError('Missing Authorization Grant token');
    }

    let parsed;
    try {
      if (typeof grantToken === 'string') {
        const decoded = Buffer.from(grantToken, 'base64url').toString('utf8');
        parsed = JSON.parse(decoded);
      } else {
        parsed = grantToken;
      }
    } catch {
      throw new AuthorizationGrantError('Malformed Authorization Grant format');
    }

    const { payload, signature } = parsed;
    if (!payload || !signature) {
      throw new AuthorizationGrantError('Invalid Grant structure: missing payload or signature');
    }

    // 1. Expiration check
    const now = Date.now();
    if (payload.expiresAt < now) {
      throw new AuthorizationGrantError('Authorization Grant has expired');
    }

    // 2. Replay check (nonce uniqueness)
    if (usedNonces.has(payload.nonce)) {
      throw new AuthorizationGrantError('Authorization Grant nonce has already been consumed (Replay attack detected)');
    }

    // 3. Digest check
    if (expectedDigest && payload.signingDigest.toLowerCase() !== expectedDigest.toLowerCase()) {
      throw new AuthorizationGrantError('Authorization Grant signingDigest does not match target transaction hash');
    }

    // 4. Key check
    if (expectedKeyId && payload.cofferKeyId !== expectedKeyId && payload.mpciumKeyId !== expectedKeyId) {
      throw new AuthorizationGrantError('Authorization Grant key ID does not match target wallet key');
    }

    // 5. Cryptographic signature check
    const canonicalJson = JSON.stringify(payload, Object.keys(payload).sort());
    const canonicalHash = crypto.createHash('sha256').update(canonicalJson).digest();

    const isVerified = crypto.verify(
      null,
      canonicalHash,
      config.policyEngine.publicKey,
      Buffer.from(signature, 'hex')
    );

    if (!isVerified) {
      throw new AuthorizationGrantError('Invalid Grant cryptographic signature: Policy Engine verification failed');
    }

    // Consume nonce to prevent replay
    usedNonces.set(payload.nonce, payload.expiresAt);

    return payload;
  },
};
