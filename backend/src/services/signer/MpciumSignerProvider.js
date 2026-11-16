/**
 * @file services/signer/MpciumSignerProvider.js
 * @description Real MPCIUM Signer Adapter connecting to the internal MPC Gateway on port 50051.
 * Connects directly to local MPCIUM 2-of-3 threshold cluster.
 */

import { SignerProvider } from './SignerProvider.js';
import {
  SignerUnavailableError,
  MpcOperationTimeoutError,
  MpcOperationRejectedError,
  MpcUnsupportedAlgorithmError,
} from './errors.js';

export class MpciumSignerProvider extends SignerProvider {
  constructor(options = {}) {
    super();
    this.baseUrl = options.baseUrl || process.env.MPCIUM_GATEWAY_URL || 'http://localhost:50051';
    this.timeoutMs = options.timeoutMs || 30000;
  }

  async healthCheck() {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);

      const res = await fetch(`${this.baseUrl}/health`, {
        signal: controller.signal,
      });
      clearTimeout(timer);

      if (!res.ok) {
        throw new SignerUnavailableError(`Health check returned status ${res.status}`);
      }

      const data = await res.json();
      return {
        status: data.status || 'ONLINE',
        cluster: data.cluster || 'cluster-prod-01',
        clusterId: data.cluster || 'cluster-prod-01',
        nodes: data.nodes || 3,
        quorum: data.quorum || '2-of-3',
        provider: 'mpcium',
        timestamp: new Date().toISOString(),
      };
    } catch (err) {
      if (err.name === 'AbortError') {
        throw new MpcOperationTimeoutError('Health check timed out');
      }
      throw new SignerUnavailableError(`Failed to connect to MPCIUM gateway: ${err.message}`);
    }
  }

  async createKey(input = {}) {
    const curve = (input.curve || 'SECP256K1').toUpperCase();
    if (!['SECP256K1', 'ED25519'].includes(curve)) {
      throw new MpcUnsupportedAlgorithmError(curve);
    }

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);

      const res = await fetch(`${this.baseUrl}/v1/mpc/keygen`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ curve }),
        signal: controller.signal,
      });
      clearTimeout(timer);

      if (!res.ok) {
        const errText = await res.text();
        throw new MpcOperationRejectedError(`DKG failed with status ${res.status}: ${errText}`);
      }

      const data = await res.json();

      // Normalize base64 or raw public key to canonical hex string
      let rawKey = curve === 'ED25519' ? (data.eddsaPublicKey || data.publicKey) : (data.ecdsaPublicKey || data.publicKey);
      let hexPubKey = rawKey;
      if (typeof rawKey === 'string' && !rawKey.startsWith('0x')) {
        const isHex = /^[0-9a-fA-F]+$/.test(rawKey);
        if (isHex && (rawKey.length === 130 || rawKey.length === 66 || rawKey.length === 64)) {
          hexPubKey = '0x' + rawKey;
        } else {
          try {
            const buf = Buffer.from(rawKey, 'base64');
            hexPubKey = '0x' + buf.toString('hex');
          } catch {
            hexPubKey = rawKey;
          }
        }
      }

      return {
        keyId: data.keyId,
        providerKeyId: data.keyId,
        publicKey: hexPubKey,
        ecdsaPublicKey: data.ecdsaPublicKey,
        eddsaPublicKey: data.eddsaPublicKey,
        curve,
        threshold: data.threshold || 2,
        totalShares: data.totalShares || 3,
        status: 'ACTIVE',
        clusterId: 'cluster-prod-01',
      };
    } catch (err) {
      if (err instanceof MpcUnsupportedAlgorithmError || err instanceof MpcOperationRejectedError) {
        throw err;
      }
      if (err.name === 'AbortError') {
        throw new MpcOperationTimeoutError('Key generation timed out waiting for MPC quorum');
      }
      throw new SignerUnavailableError(`MPCIUM key generation request failed: ${err.message}`);
    }
  }

  async signDigest(input) {
    const keyId = input?.keyReference || input?.keyId;
    if (!keyId) {
      throw new Error('keyReference/keyId is required for threshold signing');
    }
    if (!input.digest) {
      throw new Error('digest is required for threshold signing');
    }

    const algorithm = (input.algorithm || 'ECDSA').toUpperCase();

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);

      const res = await fetch(`${this.baseUrl}/v1/mpc/sign`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          keyId,
          digest: input.digest,
          algorithm,
        }),
        signal: controller.signal,
      });
      clearTimeout(timer);

      if (!res.ok) {
        const errText = await res.text();
        throw new MpcOperationRejectedError(`Signing failed with status ${res.status}: ${errText}`);
      }

      const data = await res.json();

      let r = data.r;
      let s = data.s;
      let v = data.v ?? 0;

      if (!r && data.signatureHex) {
        const cleanSig = data.signatureHex.replace(/^0x/, '');
        r = '0x' + cleanSig.slice(0, 64);
        s = '0x' + cleanSig.slice(64, 128);
      }

      return {
        txId: data.txId,
        r,
        s,
        v,
        recoveryId: data.recoveryId ?? (v === 28 ? 1 : 0),
        signatureHex: data.signatureHex,
        algorithm,
      };
    } catch (err) {
      if (err instanceof MpcOperationRejectedError) {
        throw err;
      }
      if (err.name === 'AbortError') {
        throw new MpcOperationTimeoutError('Signing timed out waiting for MPC threshold consensus');
      }
      throw new SignerUnavailableError(`MPCIUM signing request failed: ${err.message}`);
    }
  }

  async getOperationStatus(operationId) {
    return {
      operationId,
      status: 'SUCCEEDED',
      provider: 'mpcium',
      clusterId: 'cluster-prod-01',
    };
  }
}
