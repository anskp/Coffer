/**
 * @file test/part2_authorization_grant.test.js
 * @description Unit tests for Transaction-Bound Authorization Grant validation.
 * Verifies cryptographic signatures, expiry, tenant binding, and atomic nonce replay prevention.
 */

import { test, describe } from 'node:test';
import assert from 'node:assert';
import { grantValidator, AuthorizationGrantError } from '../src/services/signer/grantValidator.js';

describe('Part 2: Transaction-Bound Authorization Grants', () => {
  const testKeyId = 'coffer-key-uuid-secp256k1-01';
  const testTenantId = 'tenant-prod-custody-01';
  const testDigest = '0xabcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789';

  test('1. Generates and validates a valid cryptographic grant token', async () => {
    const grant = await grantValidator.createGrant({
      cofferKeyId: testKeyId,
      mpciumKeyId: testKeyId,
      tenantId: testTenantId,
      chainKey: 'ETH_SEPOLIA',
      signingDigest: testDigest,
      signingAlgorithm: 'ECDSA_SECP256K1',
      approvalReference: 'tap-rule-approval-99',
      policyVersion: 2,
      ttlMs: 60000,
    });

    assert.ok(grant.rawToken, 'Must generate rawToken base64url');
    assert.ok(grant.signature, 'Must generate Ed25519 signature hex');
    assert.ok(grant.grantId, 'Must generate unique grantId');

    const verified = await grantValidator.verifyGrant(
      grant.rawToken,
      testDigest,
      testKeyId,
      testTenantId
    );

    assert.strictEqual(verified.cofferKeyId, testKeyId);
    assert.strictEqual(verified.signingDigest, testDigest.toLowerCase());
    assert.strictEqual(verified.tenantId, testTenantId);
    assert.strictEqual(verified.policyVersion, 2);
  });

  test('2. Replay attack prevention: duplicate nonce consumption is rejected', async () => {
    const grant = await grantValidator.createGrant({
      cofferKeyId: testKeyId,
      mpciumKeyId: testKeyId,
      tenantId: testTenantId,
      signingDigest: testDigest,
      approvalReference: 'tap-rule-approval-replay-test',
    });

    // 1st consumption: succeeds
    const firstCheck = await grantValidator.verifyGrant(grant.rawToken, testDigest, testKeyId);
    assert.ok(firstCheck);

    // 2nd consumption: must fail atomically
    await assert.rejects(
      async () => grantValidator.verifyGrant(grant.rawToken, testDigest, testKeyId),
      (err) => {
        assert.ok(err instanceof AuthorizationGrantError);
        assert.ok(err.message.includes('already been consumed') || err.message.includes('Replay'));
        return true;
      }
    );
  });

  test('3. Rejects grant when transaction digest does not match', async () => {
    const grant = await grantValidator.createGrant({
      cofferKeyId: testKeyId,
      signingDigest: testDigest,
      approvalReference: 'tap-rule-approval-digest-test',
    });

    const alteredDigest = '0x0000000000000000000000000000000000000000000000000000000000000001';

    await assert.rejects(
      async () => grantValidator.verifyGrant(grant.rawToken, alteredDigest, testKeyId),
      (err) => {
        assert.ok(err instanceof AuthorizationGrantError);
        assert.ok(err.message.includes('signingDigest does not match'));
        return true;
      }
    );
  });

  test('4. Rejects grant when key ID does not match target wallet key', async () => {
    const grant = await grantValidator.createGrant({
      cofferKeyId: testKeyId,
      signingDigest: testDigest,
      approvalReference: 'tap-rule-approval-key-test',
    });

    const differentKeyId = 'coffer-key-uuid-different-key';

    await assert.rejects(
      async () => grantValidator.verifyGrant(grant.rawToken, testDigest, differentKeyId),
      (err) => {
        assert.ok(err instanceof AuthorizationGrantError);
        assert.ok(err.message.includes('key ID does not match'));
        return true;
      }
    );
  });

  test('5. Rejects grant when tenant does not match request context', async () => {
    const grant = await grantValidator.createGrant({
      cofferKeyId: testKeyId,
      tenantId: 'tenant-legitimate-01',
      signingDigest: testDigest,
      approvalReference: 'tap-rule-approval-tenant-test',
    });

    await assert.rejects(
      async () => grantValidator.verifyGrant(grant.rawToken, testDigest, testKeyId, 'tenant-attacker-02'),
      (err) => {
        assert.ok(err instanceof AuthorizationGrantError);
        assert.ok(err.message.includes('tenant does not match'));
        return true;
      }
    );
  });

  test('6. Rejects expired grant token', async () => {
    const grant = await grantValidator.createGrant({
      cofferKeyId: testKeyId,
      signingDigest: testDigest,
      approvalReference: 'tap-rule-approval-expired-test',
      ttlMs: -1000, // expired 1 second ago
    });

    await assert.rejects(
      async () => grantValidator.verifyGrant(grant.rawToken, testDigest, testKeyId),
      (err) => {
        assert.ok(err instanceof AuthorizationGrantError);
        assert.ok(err.message.includes('expired'));
        return true;
      }
    );
  });

  test('7. Rejects tampered signature', async () => {
    const grant = await grantValidator.createGrant({
      cofferKeyId: testKeyId,
      signingDigest: testDigest,
      approvalReference: 'tap-rule-approval-tamper-test',
    });

    // Tamper with payload
    const decoded = JSON.parse(Buffer.from(grant.rawToken, 'base64url').toString('utf8'));
    decoded.payload.policyVersion = 999; // Tampered!
    const tamperedToken = Buffer.from(JSON.stringify(decoded)).toString('base64url');

    await assert.rejects(
      async () => grantValidator.verifyGrant(tamperedToken, testDigest, testKeyId),
      (err) => {
        assert.ok(err instanceof AuthorizationGrantError);
        assert.ok(err.message.includes('signature: Policy Engine verification failed'));
        return true;
      }
    );
  });
});

