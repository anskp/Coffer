/**
 * @file signerGateway.test.js
 * @description Unit tests for MockSignerAdapter and refined AuthorizationGrantValidator.
 */

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import * as ed from '@noble/ed25519';

import { MockSignerAdapter, AuthorizationGrantValidator } from '../src/index.js';

describe('Signer Gateway & Refined Authorization Grant Tests', () => {
  const signer = new MockSignerAdapter();

  test('1. Create Key ceremony via SignerProvider', async () => {
    const key = await signer.createKey('cluster-01', 'secp256k1', 2, 3);
    assert.ok(key.keyReferenceId.startsWith('key_mock_'));
    assert.ok(key.publicKeyHex.startsWith('04'));
    assert.equal(key.publicKeyHex.length, 130, 'Uncompressed public key should be 65 bytes');
  });

  test('2. Execute threshold signing ceremony', async () => {
    const key = await signer.createKey('cluster-01', 'secp256k1', 2, 3);
    const mockDigest = '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef';
    const mockGrant = { grantId: 'grnt_01', expiresAt: Math.floor(Date.now() / 1000) + 30 };

    const sig = await signer.signDigest(mockGrant, key.keyReferenceId, mockDigest);
    assert.ok(sig.r);
    assert.ok(sig.s);
    assert.equal(sig.v, 27);
    assert.ok(sig.rawSignatureHex);
  });

  test('3. Query cluster quorum health', async () => {
    const health = await signer.getClusterHealth('cluster-01');
    assert.equal(health.status, 'HEALTHY');
    assert.equal(health.quorumAvailable, true);
    assert.equal(health.activeNodes.length, 3);
  });

  test('4. Authorization Grant Validation - Rejection on digest or key mismatch', async () => {
    const privKey = ed.utils.randomPrivateKey();
    const pubKey = await ed.getPublicKeyAsync(privKey);
    const pubKeyHex = Buffer.from(pubKey).toString('hex');

    const validator = new AuthorizationGrantValidator({ policyEnginePublicKeyHex: pubKeyHex });

    const grant = {
      grantId: 'grnt_test_01',
      tenantId: 'ten_01',
      cofferKeyId: 'key_01',
      mpciumKeyId: 'mpc_key_01',
      chainKey: 'ETH_SEPOLIA',
      signingAlgorithm: 'ECDSA_SECP256K1',
      intentId: 'tx_01',
      policyVersion: 1,
      approvalReference: ['user_admin_01'],
      signingDigest: '0x3a4b8c0000000000000000000000000000000000000000000000000000000000',
      allowedQuorum: ['node-1', 'node-2'],
      threshold: 2,
      nonce: 'nonce_unique_123',
      expiresAt: Math.floor(Date.now() / 1000) + 30,
      policySignature: 'dummy',
    };

    const result = await validator.validate(grant, {
      digestHex: '0xdifferentdigest',
      cofferKeyId: 'key_01',
      chainKey: 'ETH_SEPOLIA',
    });

    assert.equal(result.valid, false);
    assert.equal(result.error, 'DIGEST_MISMATCH');
  });

  test('5. Authorization Grant Validation - Zero-replay nonce protection', async () => {
    const privKey = ed.utils.randomPrivateKey();
    const pubKey = await ed.getPublicKeyAsync(privKey);
    const pubKeyHex = Buffer.from(pubKey).toString('hex');

    const validator = new AuthorizationGrantValidator({ policyEnginePublicKeyHex: pubKeyHex });

    const grant = {
      grantId: 'grnt_valid_01',
      tenantId: 'ten_01',
      cofferKeyId: 'key_01',
      mpciumKeyId: 'mpc_key_01',
      chainKey: 'ETH_SEPOLIA',
      signingAlgorithm: 'ECDSA_SECP256K1',
      intentId: 'tx_01',
      policyVersion: 1,
      approvalReference: ['user_admin_01'],
      signingDigest: '0x3a4b8c0000000000000000000000000000000000000000000000000000000000',
      allowedQuorum: ['node-1', 'node-2'],
      threshold: 2,
      nonce: 'nonce_replay_test',
      expiresAt: Math.floor(Date.now() / 1000) + 30,
    };

    // Sign the grant
    const grantBytes = validator.computeGrantDigest(grant);
    const sigBytes = await ed.signAsync(grantBytes, privKey);
    grant.policySignature = Buffer.from(sigBytes).toString('hex');

    // First validation must succeed
    const firstCheck = await validator.validate(grant, {
      digestHex: grant.signingDigest,
      cofferKeyId: 'key_01',
      chainKey: 'ETH_SEPOLIA',
    });
    assert.equal(firstCheck.valid, true);

    // Second validation with the SAME nonce must be REJECTED!
    const replayCheck = await validator.validate(grant, {
      digestHex: grant.signingDigest,
      cofferKeyId: 'key_01',
      chainKey: 'ETH_SEPOLIA',
    });
    assert.equal(replayCheck.valid, false);
    assert.equal(replayCheck.error, 'AUTHORIZATION_GRANT_ALREADY_CONSUMED');
  });
});
