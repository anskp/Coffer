/**
 * @file test/grantValidator.test.js
 * @description Unit tests for Policy Engine Authorization Grant Generator and Verifier.
 */

import { test, describe } from 'node:test';
import assert from 'node:assert';
import { grantValidator, AuthorizationGrantError } from '../src/mpcium/grantValidator.js';

describe('Authorization Grant Generator & Verifier', () => {
  const testKeyId = 'coffer-key-uuid-1234';
  const testDigest = '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef';

  test('generates and verifies a valid cryptographic Authorization Grant', async () => {
    const grant = await grantValidator.createGrant({
      cofferKeyId: testKeyId,
      mpciumKeyId: testKeyId,
      chainKey: 'ETH_SEPOLIA',
      signingDigest: testDigest,
      signingAlgorithm: 'ECDSA_SECP256K1',
      approvalReference: 'test-approval-01',
      policyVersion: 1,
      ttlMs: 60000,
    });

    assert.ok(grant.rawToken, 'Grant raw token should exist');
    assert.ok(grant.signature, 'Grant signature should exist');

    const verified = await grantValidator.verifyGrant(grant.rawToken, testDigest, testKeyId);
    assert.strictEqual(verified.cofferKeyId, testKeyId);
    assert.strictEqual(verified.signingDigest, testDigest.toLowerCase());
  });

  test('rejects replay attack with duplicate nonce', async () => {
    const grant = await grantValidator.createGrant({
      cofferKeyId: testKeyId,
      mpciumKeyId: testKeyId,
      chainKey: 'ETH_SEPOLIA',
      signingDigest: testDigest,
      approvalReference: 'test-approval-02',
    });

    // First consumption succeeds
    await grantValidator.verifyGrant(grant.rawToken, testDigest, testKeyId);

    // Second consumption must fail due to nonce consumption
    await assert.rejects(
      async () => {
        await grantValidator.verifyGrant(grant.rawToken, testDigest, testKeyId);
      },
      (err) => {
        assert.ok(err.message.includes('already been consumed') || err.message.includes('Replay'));
        return true;
      }
    );
  });

  test('rejects grant when transaction digest does not match', async () => {
    const grant = await grantValidator.createGrant({
      cofferKeyId: testKeyId,
      mpciumKeyId: testKeyId,
      chainKey: 'ETH_SEPOLIA',
      signingDigest: testDigest,
      approvalReference: 'test-approval-03',
    });

    const alteredDigest = '0x9999999990abcdef1234567890abcdef1234567890abcdef1234567890abcdef';

    await assert.rejects(
      async () => {
        await grantValidator.verifyGrant(grant.rawToken, alteredDigest, testKeyId);
      },
      (err) => {
        assert.ok(err.message.includes('does not match target transaction hash'));
        return true;
      }
    );
  });

  test('rejects expired grant token', async () => {
    const grant = await grantValidator.createGrant({
      cofferKeyId: testKeyId,
      mpciumKeyId: testKeyId,
      chainKey: 'ETH_SEPOLIA',
      signingDigest: testDigest,
      approvalReference: 'test-approval-04',
      ttlMs: -1000, // already expired
    });

    await assert.rejects(
      async () => {
        await grantValidator.verifyGrant(grant.rawToken, testDigest, testKeyId);
      },
      (err) => {
        assert.ok(err.message.includes('expired'));
        return true;
      }
    );
  });
});

