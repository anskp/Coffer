/**
 * @file mockAdapter.js
 * @description In-memory MockSignerAdapter for deterministic unit/integration testing.
 */

import crypto from 'node:crypto';
import { SignerProvider } from '../signerProvider.js';

export class MockSignerAdapter extends SignerProvider {
  constructor() {
    super();
    this.keys = new Map();
  }

  async createKey(clusterId, curve, threshold, totalShares) {
    const keyReferenceId = `key_mock_${crypto.randomUUID()}`;
    // Mock uncompressed 65-byte secp256k1 public key (04 + 64 hex chars)
    const mockPub = '04' + crypto.randomBytes(64).toString('hex');
    const mockChainCode = crypto.randomBytes(32).toString('hex');

    this.keys.set(keyReferenceId, {
      curve,
      threshold,
      totalShares,
      publicKeyHex: mockPub,
      chainCodeHex: mockChainCode,
    });

    return {
      keyReferenceId,
      publicKeyHex: mockPub,
      chainCodeHex: mockChainCode,
    };
  }

  async signDigest(authGrant, keyReferenceId, digestHex) {
    if (!this.keys.has(keyReferenceId)) {
      throw new Error(`Key ${keyReferenceId} not found in mock store`);
    }

    // Generate mock canonical r, s, v
    const r = crypto.randomBytes(32).toString('hex');
    const s = crypto.randomBytes(32).toString('hex');
    const v = 27;

    return {
      r,
      s,
      v,
      rawSignatureHex: `${r}${s}`,
    };
  }

  async reshareKey(keyReferenceId, oldNodeIds, newNodeIds, newThreshold) {
    if (!this.keys.has(keyReferenceId)) {
      return false;
    }
    const key = this.keys.get(keyReferenceId);
    key.threshold = newThreshold;
    key.totalShares = newNodeIds.length;
    return true;
  }

  async getClusterHealth(clusterId) {
    return {
      status: 'HEALTHY',
      quorumAvailable: true,
      activeNodes: ['mock-node-1', 'mock-node-2', 'mock-node-3'],
    };
  }
}

