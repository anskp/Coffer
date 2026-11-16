/**
 * @file test/part4_emergency_controls.test.js
 * @description Emergency Pause & Recovery Controls across Scopes (PLATFORM, TENANT, NETWORK).
 * Implements COFFER Part 4 Section 8 & Section 16.1 specifications.
 */

import { test, describe, before, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { prisma } from '../src/db.js';
import { emergencyControlService } from '../src/services/policy/emergencyControlService.js';
import { grantValidator, AuthorizationGrantError } from '../src/services/signer/grantValidator.js';

describe('Part 4: Emergency Pause & Break-Glass Controls', () => {
  let tenantA;
  let tenantB;
  let keyRef;
  const mockDigest = '0x' + crypto.randomBytes(32).toString('hex');

  before(async () => {
    // Clean up any lingering active pauses
    if (prisma && prisma.emergencyPause) {
      await prisma.emergencyPause.updateMany({
        where: { paused: true },
        data: { paused: false, unpausedAt: new Date(), unpausedBy: 'test-cleanup' },
      });
    }

    tenantA = await prisma.tenant.create({ data: { name: `Emergency Tenant A ${Date.now()}` } });
    tenantB = await prisma.tenant.create({ data: { name: `Emergency Tenant B ${Date.now()}` } });
    keyRef = await prisma.keyReference.findFirst();
  });

  after(async () => {
    // Restore unpaused state after test suite
    if (prisma && prisma.emergencyPause) {
      await prisma.emergencyPause.updateMany({
        where: { paused: true },
        data: { paused: false, unpausedAt: new Date(), unpausedBy: 'test-teardown' },
      });
    }
  });

  test('1. Activate global PLATFORM pause and verify isPaused state', async () => {
    const pauseRec = await emergencyControlService.pause({
      scope: 'PLATFORM',
      reason: 'Global critical protocol vulnerability',
      actorId: 'security-admin-01',
    });

    assert.ok(pauseRec.id);
    assert.equal(pauseRec.scope, 'PLATFORM');
    assert.equal(pauseRec.paused, true);

    const check = await emergencyControlService.isPaused({ tenantId: tenantA.id });
    assert.equal(check.paused, true);
    assert.equal(check.scope, 'PLATFORM');
    assert.equal(check.reason, 'Global critical protocol vulnerability');
  });

  test('2. Global PLATFORM pause strictly blocks grant verification fail-closed', async () => {
    // Generate valid grant for Tenant A
    const grant = await grantValidator.createGrant({
      cofferKeyId: keyRef?.id || 'mock-key-1',
      tenantId: tenantA.id,
      walletId: 'wallet-a1',
      chainKey: 'ethereum-sepolia',
      signingDigest: mockDigest,
      approvalReference: 'rule-test-1',
    });

    await assert.rejects(
      async () => {
        await grantValidator.verifyGrant(
          grant.rawToken,
          mockDigest,
          keyRef?.id || 'mock-key-1',
          tenantA.id,
          'ethereum-sepolia'
        );
      },
      (err) => {
        assert.ok(err instanceof AuthorizationGrantError);
        assert.match(err.message, /Signing is paused by emergency control/);
        return true;
      }
    );
  });

  test('3. Unpause PLATFORM scope successfully restores signing operations', async () => {
    await emergencyControlService.unpause({
      scope: 'PLATFORM',
      actorId: 'security-admin-01',
      reason: 'Patched and verified',
    });

    const check = await emergencyControlService.isPaused({ tenantId: tenantA.id });
    assert.equal(check.paused, false);

    // Verify grant again with fresh nonce
    const grant = await grantValidator.createGrant({
      cofferKeyId: keyRef?.id || 'mock-key-1',
      tenantId: tenantA.id,
      walletId: 'wallet-a1',
      chainKey: 'ethereum-sepolia',
      signingDigest: mockDigest,
      approvalReference: 'rule-test-2',
    });

    const verified = await grantValidator.verifyGrant(
      grant.rawToken,
      mockDigest,
      keyRef?.id || 'mock-key-1',
      tenantA.id,
      'ethereum-sepolia'
    );
    assert.ok(verified);
    assert.equal(verified.tenantId, tenantA.id);
  });

  test('4. Scoped TENANT pause halts affected tenant while allowing unaffected tenant', async () => {
    // Pause only Tenant A
    await emergencyControlService.pause({
      scope: 'TENANT',
      scopeId: tenantA.id,
      reason: 'Suspicious API key compromise on Tenant A',
      actorId: 'ops-admin-02',
    });

    // Check states
    const checkA = await emergencyControlService.isPaused({ tenantId: tenantA.id });
    assert.equal(checkA.paused, true);
    assert.equal(checkA.scope, 'TENANT');

    const checkB = await emergencyControlService.isPaused({ tenantId: tenantB.id });
    assert.equal(checkB.paused, false);

    // Grant for Tenant A is blocked
    const grantA = await grantValidator.createGrant({
      cofferKeyId: keyRef?.id || 'mock-key-1',
      tenantId: tenantA.id,
      walletId: 'wallet-a2',
      chainKey: 'ethereum-sepolia',
      signingDigest: mockDigest,
      approvalReference: 'rule-test-3',
    });

    await assert.rejects(
      async () => {
        await grantValidator.verifyGrant(
          grantA.rawToken,
          mockDigest,
          keyRef?.id || 'mock-key-1',
          tenantA.id,
          'ethereum-sepolia'
        );
      },
      (err) => {
        assert.ok(err instanceof AuthorizationGrantError);
        assert.match(err.message, /Signing is paused by emergency control/);
        return true;
      }
    );

    // Grant for Tenant B succeeds
    const grantB = await grantValidator.createGrant({
      cofferKeyId: keyRef?.id || 'mock-key-1',
      tenantId: tenantB.id,
      walletId: 'wallet-b1',
      chainKey: 'ethereum-sepolia',
      signingDigest: mockDigest,
      approvalReference: 'rule-test-4',
    });

    const verifiedB = await grantValidator.verifyGrant(
      grantB.rawToken,
      mockDigest,
      keyRef?.id || 'mock-key-1',
      tenantB.id,
      'ethereum-sepolia'
    );
    assert.ok(verifiedB);
    assert.equal(verifiedB.tenantId, tenantB.id);

    // Unpause Tenant A
    await emergencyControlService.unpause({
      scope: 'TENANT',
      scopeId: tenantA.id,
      actorId: 'ops-admin-02',
    });
  });

  test('5. Scoped NETWORK pause halts target network while allowing other networks', async () => {
    // Pause ethereum-sepolia
    await emergencyControlService.pause({
      scope: 'NETWORK',
      scopeId: 'ethereum-sepolia',
      reason: 'Sepolia RPC node unscheduled hardfork/reorg',
      actorId: 'node-engineer-01',
    });

    const grantSepolia = await grantValidator.createGrant({
      cofferKeyId: keyRef?.id || 'mock-key-1',
      tenantId: tenantB.id,
      walletId: 'wallet-b2',
      chainKey: 'ethereum-sepolia',
      signingDigest: mockDigest,
      approvalReference: 'rule-test-5',
    });

    await assert.rejects(
      async () => {
        await grantValidator.verifyGrant(
          grantSepolia.rawToken,
          mockDigest,
          keyRef?.id || 'mock-key-1',
          tenantB.id,
          'ethereum-sepolia'
        );
      },
      (err) => {
        assert.ok(err instanceof AuthorizationGrantError);
        assert.match(err.message, /Signing is paused by emergency control/);
        return true;
      }
    );

    // bnb-testnet grant succeeds
    const grantBsc = await grantValidator.createGrant({
      cofferKeyId: keyRef?.id || 'mock-key-1',
      tenantId: tenantB.id,
      walletId: 'wallet-b3',
      chainKey: 'bnb-testnet',
      signingDigest: mockDigest,
      approvalReference: 'rule-test-6',
    });

    const verifiedBsc = await grantValidator.verifyGrant(
      grantBsc.rawToken,
      mockDigest,
      keyRef?.id || 'mock-key-1',
      tenantB.id,
      'bnb-testnet'
    );
    assert.ok(verifiedBsc);

    // Clean up pause
    await emergencyControlService.unpause({
      scope: 'NETWORK',
      scopeId: 'ethereum-sepolia',
      actorId: 'node-engineer-01',
    });
  });

  test('6. listActivePauses accurately filters active pause records', async () => {
    await emergencyControlService.pause({
      scope: 'TENANT',
      scopeId: tenantA.id,
      reason: 'Audit investigation',
      actorId: 'auditor-01',
    });

    const pausesForA = await emergencyControlService.listActivePauses(tenantA.id);
    assert.ok(pausesForA.length >= 1);
    assert.ok(pausesForA.some((p) => p.scopeId === tenantA.id));

    const pausesForB = await emergencyControlService.listActivePauses(tenantB.id);
    assert.ok(!pausesForB.some((p) => p.scopeId === tenantA.id));

    // Clean up
    await emergencyControlService.unpause({
      scope: 'TENANT',
      scopeId: tenantA.id,
      actorId: 'auditor-01',
    });
  });
});

