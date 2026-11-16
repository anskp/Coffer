/**
 * @file test/part4_policy_engine.test.js
 * @description Policy Engine Determinism, Rule Evaluation, and Version Lifecycle Tests.
 * Implements COFFER Part 4 Section 4 & 16.1 specifications.
 */

import { test, describe, before } from 'node:test';
import assert from 'node:assert/strict';
import { prisma } from '../src/db.js';
import { policyEvaluator, POLICY_DECISION } from '../src/services/policy/policyEvaluator.js';
import { policyService } from '../src/services/policy/policyService.js';
import { emergencyControlService } from '../src/services/policy/emergencyControlService.js';
import { allowlistService } from '../src/services/policy/allowlistService.js';

describe('Part 4: Institutional Policy Engine & TAP Lifecycle', () => {
  let tenant;
  let policy;

  before(async () => {
    tenant = await prisma.tenant.create({ data: { name: `Policy Tenant ${Date.now()}` } });

    // Ensure clean emergency state
    await prisma.emergencyPause.updateMany({
      where: { paused: true },
      data: { paused: false },
    });

    const activePolicyInfo = await policyService.getActivePolicy(tenant.id);
    policy = activePolicyInfo;
  });

  test('1. Allows transfer when amount is below approval threshold', async () => {
    const intent = {
      id: `intent-${Date.now()}-1`,
      tenantId: tenant.id,
      networkId: 'ethereum-sepolia',
      chainKey: 'ethereum-sepolia',
      destinationAddress: '0x70997970c51812dc3a010c7d01b50e0d17dc79c8',
      amount: '500000000000000000', // 0.5 ETH (below 1.0 ETH threshold)
    };

    const evaluation = await policyEvaluator.evaluateIntent({ intent });
    assert.equal(evaluation.decision, POLICY_DECISION.ALLOW);
    assert.ok(evaluation.evaluationId);
  });

  test('2. Requires institutional approval when amount meets or exceeds threshold', async () => {
    const intent = {
      id: `intent-${Date.now()}-2`,
      tenantId: tenant.id,
      networkId: 'ethereum-sepolia',
      chainKey: 'ethereum-sepolia',
      destinationAddress: '0x70997970c51812dc3a010c7d01b50e0d17dc79c8',
      amount: '2000000000000000000', // 2.0 ETH (>= 1.0 ETH threshold)
    };

    const evaluation = await policyEvaluator.evaluateIntent({ intent });
    assert.equal(evaluation.decision, POLICY_DECISION.REQUIRE_APPROVAL);
    assert.equal(evaluation.requiredQuorum, 2);
    assert.ok(evaluation.reason.includes('approval required'));
  });

  test('3. Denies transfer when amount exceeds maximum per-transaction limit', async () => {
    const intent = {
      id: `intent-${Date.now()}-3`,
      tenantId: tenant.id,
      networkId: 'ethereum-sepolia',
      chainKey: 'ethereum-sepolia',
      destinationAddress: '0x70997970c51812dc3a010c7d01b50e0d17dc79c8',
      amount: '15000000000000000000', // 15.0 ETH (> 10.0 ETH max limit)
    };

    const evaluation = await policyEvaluator.evaluateIntent({ intent });
    assert.equal(evaluation.decision, POLICY_DECISION.DENY);
    assert.ok(evaluation.reason.includes('maximum'));
  });

  test('4. Emergency pause overrides allow rules with immediate DENY', async () => {
    // Activate tenant emergency pause
    await emergencyControlService.pause({
      scope: 'TENANT',
      scopeId: tenant.id,
      reason: 'Suspicious anomaly investigation',
      actorId: 'security-admin',
    });

    const intent = {
      id: `intent-${Date.now()}-4`,
      tenantId: tenant.id,
      networkId: 'ethereum-sepolia',
      chainKey: 'ethereum-sepolia',
      destinationAddress: '0x70997970c51812dc3a010c7d01b50e0d17dc79c8',
      amount: '100000000000000000', // Small 0.1 ETH
    };

    const evaluation = await policyEvaluator.evaluateIntent({ intent });
    assert.equal(evaluation.decision, POLICY_DECISION.DENY);
    assert.ok(evaluation.reason.includes('emergency control'));

    // Cleanup unpause
    await emergencyControlService.unpause({
      scope: 'TENANT',
      scopeId: tenant.id,
      actorId: 'security-admin',
    });
  });

  test('5. Enforces destination allowlist when rule is activated', async () => {
    const unlistedAddress = '0x999999cf1046e68e36e1aa2e0e07105eddd77934';
    const listedAddress = '0x1111111254fb6c44bac0bed2854e76f90643097d';

    await allowlistService.addEntry({
      tenantId: tenant.id,
      address: listedAddress,
      label: 'Verified Corporate Liquidity Partner',
      addedBy: 'compliance-officer',
      status: 'ACTIVE',
    });

    // Custom policy version requiring allowlist
    const customPolicy = {
      id: 'version-allowlist-test',
      policyId: policy.policyId,
      rulesJson: [
        { type: 'EMERGENCY_PAUSE', enabled: true },
        { type: 'DESTINATION_ALLOWLIST', enabled: true, enforcement: 'DENY' },
      ],
    };

    // Unlisted recipient -> DENY
    const evalUnlisted = await policyEvaluator.evaluateIntent({
      intent: {
        id: `intent-unlisted-${Date.now()}`,
        tenantId: tenant.id,
        networkId: 'ethereum-sepolia',
        destinationAddress: unlistedAddress,
        amount: '100000000000000000',
      },
      policyVersion: customPolicy,
    });
    assert.equal(evalUnlisted.decision, POLICY_DECISION.DENY);

    // Listed recipient -> ALLOW
    const evalListed = await policyEvaluator.evaluateIntent({
      intent: {
        id: `intent-listed-${Date.now()}`,
        tenantId: tenant.id,
        networkId: 'ethereum-sepolia',
        destinationAddress: listedAddress,
        amount: '100000000000000000',
      },
      policyVersion: customPolicy,
    });
    assert.equal(evalListed.decision, POLICY_DECISION.ALLOW);
  });

  test('6. Publishes new immutable policy version and performs rollback', async () => {
    const newRules = [
      { type: 'EMERGENCY_PAUSE', enabled: true },
      { type: 'AMOUNT_THRESHOLD', enabled: true, approvalThresholdWei: '500000000000000000' }, // 0.5 ETH
    ];

    const v2 = await policyService.publishVersion({
      tenantId: tenant.id,
      policyId: policy.policyId,
      rules: newRules,
      publishedBy: 'admin-auditor',
    });

    assert.ok(v2.versionNumber > 1);

    // Rollback to version 1
    const v3Rollback = await policyService.rollbackToVersion({
      tenantId: tenant.id,
      policyId: policy.policyId,
      targetVersionNumber: 1,
      publishedBy: 'admin-auditor',
    });

    assert.equal(v3Rollback.versionNumber, v2.versionNumber + 1);
  });
});
