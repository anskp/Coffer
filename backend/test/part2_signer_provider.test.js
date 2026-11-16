/**
 * @file test/part2_signer_provider.test.js
 * @description Provider Contract Tests for COFFER Signer Providers (Mock & MPCIUM).
 * Verifies key generation, threshold signing, error normalization, and production security guards.
 */

import { test, describe } from 'node:test';
import assert from 'node:assert';
import { recoverAddress } from 'viem';
import { publicKeyToAddress } from 'viem/utils';
import * as ed from '@noble/ed25519';
import { MockSignerProvider } from '../src/services/signer/MockSignerProvider.js';
import { MpciumSignerProvider } from '../src/services/signer/MpciumSignerProvider.js';
import {
  MpcUnsupportedAlgorithmError,
  MpcKeyNotFoundError,
} from '../src/services/signer/errors.js';

describe('Part 2: SignerProvider Contract Tests', () => {
  describe('MockSignerProvider Contract Verification', () => {
    const provider = new MockSignerProvider();

    test('healthCheck returns ONLINE with 2-of-3 quorum', async () => {
      const health = await provider.healthCheck();
      assert.strictEqual(health.status, 'ONLINE');
      assert.strictEqual(health.quorum, '2-of-3');
      assert.strictEqual(health.provider, 'mock');
      assert.ok(health.timestamp);
    });

    test('createKey creates valid uncompressed SECP256K1 public key', async () => {
      const res = await provider.createKey({ curve: 'SECP256K1' });
      assert.ok(res.keyId.startsWith('mock_key_'));
      assert.strictEqual(res.curve, 'SECP256K1');
      assert.strictEqual(res.threshold, 2);
      assert.strictEqual(res.totalShares, 3);
      assert.strictEqual(res.status, 'ACTIVE');
      assert.ok(res.publicKey.startsWith('0x04'), 'Uncompressed public key must start with 0x04');
      assert.strictEqual(res.publicKey.length, 132, '0x + 130 hex characters = 132 chars');
    });

    test('createKey creates valid Ed25519 public key', async () => {
      const res = await provider.createKey({ curve: 'ED25519' });
      assert.ok(res.keyId.startsWith('mock_key_'));
      assert.strictEqual(res.curve, 'ED25519');
      assert.ok(res.publicKey.startsWith('0x'));
      assert.strictEqual(res.publicKey.length, 66, '0x + 64 hex characters = 66 chars (32 bytes)');
    });

    test('createKey rejects unsupported algorithm', async () => {
      await assert.rejects(
        async () => provider.createKey({ curve: 'BLS12_381' }),
        (err) => err instanceof MpcUnsupportedAlgorithmError
      );
    });

    test('signDigest produces cryptographically verifiable SECP256K1 signature', async () => {
      const key = await provider.createKey({ curve: 'SECP256K1' });
      const testDigest = '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef';

      const sig = await provider.signDigest({
        keyId: key.keyId,
        digest: testDigest,
        algorithm: 'ECDSA',
      });

      assert.ok(sig.r.startsWith('0x'));
      assert.ok(sig.s.startsWith('0x'));
      assert.ok(sig.v === 27 || sig.v === 28);
      assert.strictEqual(sig.algorithm, 'SECP256K1');

      // Cryptographic verification using viem
      const expectedAddress = publicKeyToAddress(key.publicKey);
      const recovered = await recoverAddress({
        hash: testDigest,
        signature: {
          r: sig.r,
          s: sig.s,
          yParity: sig.v === 28 ? 1 : 0,
        },
      });

      assert.strictEqual(recovered.toLowerCase(), expectedAddress.toLowerCase());
    });

    test('signDigest produces cryptographically verifiable Ed25519 signature', async () => {
      const key = await provider.createKey({ curve: 'ED25519' });
      const testDigest = '0x1122334455667788990011223344556677889900112233445566778899001122';

      const sig = await provider.signDigest({
        keyId: key.keyId,
        digest: testDigest,
        algorithm: 'ED25519',
      });

      assert.ok(sig.signatureHex.startsWith('0x'));
      const rawSig = Buffer.from(sig.signatureHex.slice(2), 'hex');
      const rawDigest = Buffer.from(testDigest.slice(2), 'hex');
      const rawPub = Buffer.from(key.publicKey.slice(2), 'hex');

      const isValid = await ed.verifyAsync(rawSig, rawDigest, rawPub);
      assert.strictEqual(isValid, true, 'Mock Ed25519 signature must pass cryptographic verification');
    });

    test('signDigest rejects unknown key ID', async () => {
      await assert.rejects(
        async () => provider.signDigest({
          keyId: 'non-existent-key-999',
          digest: '0x1111111111111111111111111111111111111111111111111111111111111111',
        }),
        (err) => err instanceof MpcKeyNotFoundError
      );
    });

    test('production guard: MockSignerProvider throws in NODE_ENV=production', () => {
      const originalEnv = process.env.NODE_ENV;
      try {
        process.env.NODE_ENV = 'production';
        assert.throws(
          () => new MockSignerProvider(),
          /FATAL SECURITY VIOLATION: MockSignerProvider is forbidden in production environment/
        );
      } finally {
        process.env.NODE_ENV = originalEnv;
      }
    });
  });

  describe('MpciumSignerProvider Local Cluster Integration', () => {
    const mpcium = new MpciumSignerProvider({ baseUrl: 'http://localhost:50051' });

    test('healthCheck connects to local MPCIUM gateway (port 50051)', async () => {
      try {
        const health = await mpcium.healthCheck();
        assert.strictEqual(health.status, 'ONLINE');
        assert.strictEqual(health.quorum, '2-of-3');
        assert.strictEqual(health.cluster, 'cluster-prod-01');
      } catch (err) {
        // If WSL2 gateway is offline during test run, verify error is correctly normalized
        assert.ok(err.name === 'SignerUnavailableError' || err.name === 'MpcOperationTimeoutError');
      }
    });
  });
});
