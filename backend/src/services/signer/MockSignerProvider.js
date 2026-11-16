/**
 * @file services/signer/MockSignerProvider.js
 * @description Isolated Mock Signer Provider for unit and integration testing.
 * Implements real in-memory cryptographic operations for SECP256K1 and ED25519 so that
 * post-signing cryptographic verifications pass without an external cluster.
 * STRICT ENFORCEMENT: Throws and refuses instantiation in production environments.
 */

import crypto from 'node:crypto';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import * as ed from '@noble/ed25519';
import { SignerProvider } from './SignerProvider.js';
import {
  MpcUnsupportedAlgorithmError,
  MpcKeyNotFoundError,
} from './errors.js';

// Polyfill sha512 for @noble/ed25519 if required
if (!ed.etc.sha512Sync) {
  ed.etc.sha512Sync = (...messages) => {
    const hash = crypto.createHash('sha512');
    for (const msg of messages) {
      hash.update(msg);
    }
    return new Uint8Array(hash.digest());
  };
}

export class MockSignerProvider extends SignerProvider {
  constructor() {
    super();
    if (process.env.NODE_ENV === 'production') {
      throw new Error('FATAL SECURITY VIOLATION: MockSignerProvider is forbidden in production environment');
    }
    this.keys = new Map();
  }

  async healthCheck() {
    return {
      status: 'ONLINE',
      cluster: 'cluster-mock-01',
      clusterId: 'cluster-mock-01',
      nodes: 3,
      quorum: '2-of-3',
      provider: 'mock',
      timestamp: new Date().toISOString(),
    };
  }

  async createKey(input = {}) {
    const curve = (input.curve || 'SECP256K1').toUpperCase();
    if (!['SECP256K1', 'ED25519'].includes(curve)) {
      throw new MpcUnsupportedAlgorithmError(curve);
    }

    const keyId = `mock_key_${crypto.randomUUID()}`;
    let publicKey;
    let privateAccount = null;
    let ed25519PrivKey = null;

    if (curve === 'SECP256K1') {
      const privHex = generatePrivateKey();
      privateAccount = privateKeyToAccount(privHex);
      publicKey = privateAccount.publicKey; // 0x04...
    } else {
      ed25519PrivKey = ed.utils.randomPrivateKey();
      const pubBytes = await ed.getPublicKeyAsync(ed25519PrivKey);
      publicKey = '0x' + Buffer.from(pubBytes).toString('hex');
    }

    const record = {
      keyId,
      publicKey,
      curve,
      threshold: input.threshold || 2,
      totalShares: input.totalShares || 3,
      status: 'ACTIVE',
      clusterId: 'cluster-mock-01',
      privateAccount,
      ed25519PrivKey,
      createdAt: new Date(),
    };

    this.keys.set(keyId, record);
    // Also index by public key for flexible lookup
    this.keys.set(publicKey.toLowerCase(), record);
    this.keys.set(publicKey.toLowerCase().replace(/^0x/, ''), record);

    return {
      keyId: record.keyId,
      providerKeyId: record.keyId,
      publicKey: record.publicKey,
      ecdsaPublicKey: curve === 'SECP256K1' ? record.publicKey : undefined,
      eddsaPublicKey: curve === 'ED25519' ? record.publicKey : undefined,
      curve: record.curve,
      threshold: record.threshold,
      totalShares: record.totalShares,
      status: record.status,
      clusterId: record.clusterId,
    };
  }

  async signDigest(input) {
    const keyRef = input.keyReference || input.keyId;
    const cleanKeyRef = keyRef.toLowerCase();
    const key = this.keys.get(cleanKeyRef) || this.keys.get(cleanKeyRef.replace(/^0x/, ''));

    if (!key) {
      throw new MpcKeyNotFoundError(keyRef);
    }

    const txId = `tx_${crypto.randomUUID()}`;
    const normalizedDigest = input.digest.startsWith('0x') ? input.digest : `0x${input.digest}`;

    if (key.curve === 'SECP256K1') {
      const sigHex = await key.privateAccount.sign({ hash: normalizedDigest });
      // sigHex is 0x + 64 bytes (r + s) + 1 byte (v: 1b or 1c => 27 or 28)
      const r = '0x' + sigHex.slice(2, 66);
      const s = '0x' + sigHex.slice(66, 130);
      const v = parseInt(sigHex.slice(130, 132), 16);

      return {
        txId,
        r,
        s,
        v,
        recoveryId: v === 28 ? 1 : 0,
        signatureHex: sigHex,
        algorithm: 'SECP256K1',
      };
    } else {
      const digestBytes = Buffer.from(normalizedDigest.replace(/^0x/, ''), 'hex');
      const sigBytes = await ed.signAsync(digestBytes, key.ed25519PrivKey);
      const sigHex = Buffer.from(sigBytes).toString('hex');
      const r = '0x' + sigHex.slice(0, 64);
      const s = '0x' + sigHex.slice(64, 128);

      return {
        txId,
        r,
        s,
        v: 0,
        signatureHex: `0x${sigHex}`,
        algorithm: 'ED25519',
      };
    }
  }

  async getOperationStatus(operationId) {
    return {
      operationId,
      status: 'SUCCEEDED',
      provider: 'mock',
    };
  }
}
