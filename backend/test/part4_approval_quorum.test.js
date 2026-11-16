/**
 * @file test/part4_approval_quorum.test.js
 * @description Approval Quorum, Separation of Duties, and Intent Hash Invalidation Tests.
 * Implements COFFER Part 4 Section 5 & 16.1 specifications.
 */

import { test, describe, before } from 'node:test';
import assert from 'node:assert/strict';
import { prisma } from '../src/db.js';
import {
  approvalService,
  InitiatorSelfApprovalError,
  DuplicateVoteError,
  ApprovalIntentMismatchError,
} from '../src/services/policy/approvalService.js';

describe('Part 4: Approval Quorum, Separation of Duties & Intent Integrity', () => {
  let tenant;
  let vault;
  let wallet;
  let initiatorUserId;
  let approver1Id;
  let approver2Id;
  let policyVersion;
  let network;

  before(async () => {
    tenant = await prisma.tenant.findFirst();
    if (!tenant) {
      tenant = await prisma.tenant.create({ data: { name: `Approval Tenant ${Date.now()}` } });
    }

    network = await prisma.network.findFirst({ where: { networkCode: 'ethereum-sepolia' } });
    if (!network) {
      network = await prisma.network.findFirst();
    }
    if (!network) {
      network = await prisma.network.create({
        data: {
          networkCode: 'ethereum-sepolia',
          name: 'Ethereum Sepolia',
          family: 'EVM',
          environment: 'TESTNET',
          chainId: 11155111n,
          nativeAssetSymbol: 'ETH',
          nativeAssetName: 'Sepolia Ether',
          status: 'ACTIVE',
        },
      });
    }

    let workspace = await prisma.workspace.findFirst({ where: { tenantId: tenant.id } });
    if (!workspace) {
      workspace = await prisma.workspace.create({ data: { tenantId: tenant.id, name: 'Approval Workspace' } });
    }

    vault = await prisma.vaultAccount.create({
      data: { tenantId: tenant.id, workspaceId: workspace.id, name: `Approval Vault ${Date.now()}` },
    });

    const keyRef = await prisma.keyReference.findFirst();
    wallet = await prisma.wallet.create({
      data: {
        vaultAccountId: vault.id,
        assetId: 'ETH',
        chainKey: 'ETH_SEPOLIA',
        keyReferenceId: keyRef?.id || 'mock-key',
        status: 'ACTIVE',
      },
    });

    const principal = await prisma.apiPrincipal.create({
      data: {
        tenantId: tenant.id,
        workspaceId: workspace.id,
        name: 'Initiator Principal',
        apiKey: `key-${Date.now()}`,
        publicKeyPem: '-----BEGIN PUBLIC KEY-----\nMFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAE\n-----END PUBLIC KEY-----',
        role: 'OPERATOR',
      },
    });
    initiatorUserId = principal.id;
    const u1 = await prisma.user.create({
      data: {
        tenantId: tenant.id,
        email: `approver1_${Date.now()}@test.com`,
        passwordHash: 'hash',
        role: 'ADMIN',
      },
    });
    approver1Id = u1.id;

    const u2 = await prisma.user.create({
      data: {
        tenantId: tenant.id,
        email: `approver2_${Date.now()}@test.com`,
        passwordHash: 'hash',
        role: 'SIGNER',
      },
    });
    approver2Id = u2.id;

    // Create a policy version
    let policy = await prisma.policy.findFirst({ where: { tenantId: tenant.id } });
    if (!policy) {
      policy = await prisma.policy.create({
        data: { tenantId: tenant.id, name: 'Approval Policy', status: 'ACTIVE' },
      });
    }

    policyVersion = await prisma.policyVersion.create({
      data: {
        policyId: policy.id,
        versionNumber: Math.floor(Date.now() / 1000),
        rulesJson: [{ type: 'APPROVAL_QUORUM', requiredQuorum: 2 }],
      },
    });
  });

  test('1. Creates ApprovalRequest bound to deterministic intent hash', async () => {
    const intent = await prisma.transactionIntent.create({
      data: {
        tenantId: tenant.id,
        vaultAccountId: vault.id,
        sourceWalletId: wallet.id,
        apiPrincipalId: initiatorUserId,
        externalTxId: `ext-${Date.now()}-1`,
        assetId: 'ETH',
        chainKey: 'ethereum-sepolia',
        networkId: network.id,
        destinationAddress: '0x70997970c51812dc3a010c7d01b50e0d17dc79c8',
        amount: '3000000000000000000', // 3 ETH
        status: 'PENDING_APPROVAL',
      },
    });

    const req = await approvalService.createApprovalRequest({
      intent,
      policyVersionId: policyVersion.id,
      requiredQuorum: 2,
    });

    assert.ok(req.id);
    assert.equal(req.status, 'PENDING');
    assert.equal(req.requiredQuorum, 2);
    assert.ok(req.intentHash);
    assert.equal(req.intentHash.length, 64);
  });

  test('2. Separation of Duties: Strictly prevents initiator self-approval', async () => {
    const intent = await prisma.transactionIntent.create({
      data: {
        tenantId: tenant.id,
        vaultAccountId: vault.id,
        sourceWalletId: wallet.id,
        apiPrincipalId: initiatorUserId,
        externalTxId: `ext-${Date.now()}-2`,
        assetId: 'ETH',
        chainKey: 'ethereum-sepolia',
        networkId: network.id,
        destinationAddress: '0x70997970c51812dc3a010c7d01b50e0d17dc79c8',
        amount: '3000000000000000000',
        status: 'PENDING_APPROVAL',
      },
    });

    const req = await approvalService.createApprovalRequest({
      intent,
      policyVersionId: policyVersion.id,
      requiredQuorum: 2,
    });

    await assert.rejects(
      async () => {
        await approvalService.recordDecision({
          requestId: req.id,
          userId: initiatorUserId, // Same as initiator
          decision: 'APPROVED',
        });
      },
      (err) => {
        assert.ok(err instanceof InitiatorSelfApprovalError);
        return true;
      }
    );
  });

  test('3. Rejects duplicate votes from identical approver', async () => {
    const intent = await prisma.transactionIntent.create({
      data: {
        tenantId: tenant.id,
        vaultAccountId: vault.id,
        sourceWalletId: wallet.id,
        apiPrincipalId: initiatorUserId,
        externalTxId: `ext-${Date.now()}-3`,
        assetId: 'ETH',
        chainKey: 'ethereum-sepolia',
        networkId: network.id,
        destinationAddress: '0x70997970c51812dc3a010c7d01b50e0d17dc79c8',
        amount: '3000000000000000000',
        status: 'PENDING_APPROVAL',
      },
    });

    const req = await approvalService.createApprovalRequest({
      intent,
      policyVersionId: policyVersion.id,
      requiredQuorum: 2,
    });

    // First vote succeeds
    const firstVote = await approvalService.recordDecision({
      requestId: req.id,
      userId: approver1Id,
      decision: 'APPROVED',
    });
    assert.equal(firstVote.status, 'PENDING');
    assert.equal(firstVote.quorumMet, false);

    // Second vote from SAME approver throws DuplicateVoteError
    await assert.rejects(
      async () => {
        await approvalService.recordDecision({
          requestId: req.id,
          userId: approver1Id,
          decision: 'APPROVED',
        });
      },
      (err) => {
        assert.ok(err instanceof DuplicateVoteError);
        return true;
      }
    );
  });

  test('4. Satisfies quorum when 2 independent approvers approve', async () => {
    const intent = await prisma.transactionIntent.create({
      data: {
        tenantId: tenant.id,
        vaultAccountId: vault.id,
        sourceWalletId: wallet.id,
        apiPrincipalId: initiatorUserId,
        externalTxId: `ext-${Date.now()}-4`,
        assetId: 'ETH',
        chainKey: 'ethereum-sepolia',
        networkId: network.id,
        destinationAddress: '0x70997970c51812dc3a010c7d01b50e0d17dc79c8',
        amount: '3000000000000000000',
        status: 'PENDING_APPROVAL',
      },
    });

    const req = await approvalService.createApprovalRequest({
      intent,
      policyVersionId: policyVersion.id,
      requiredQuorum: 2,
    });

    // Approver 1 votes
    const vote1 = await approvalService.recordDecision({
      requestId: req.id,
      userId: approver1Id,
      decision: 'APPROVED',
    });
    assert.equal(vote1.status, 'PENDING');

    // Approver 2 votes -> Quorum met
    const vote2 = await approvalService.recordDecision({
      requestId: req.id,
      userId: approver2Id,
      decision: 'APPROVED',
    });
    assert.equal(vote2.status, 'APPROVED');
    assert.equal(vote2.quorumMet, true);

    // Verify updated intent state in DB
    const updatedIntent = await prisma.transactionIntent.findUnique({ where: { id: intent.id } });
    assert.equal(updatedIntent.status, 'QUEUED');
  });

  test('5. Rejection by an approver immediately rejects request and intent', async () => {
    const intent = await prisma.transactionIntent.create({
      data: {
        tenantId: tenant.id,
        vaultAccountId: vault.id,
        sourceWalletId: wallet.id,
        apiPrincipalId: initiatorUserId,
        externalTxId: `ext-${Date.now()}-5`,
        assetId: 'ETH',
        chainKey: 'ethereum-sepolia',
        networkId: network.id,
        destinationAddress: '0x70997970c51812dc3a010c7d01b50e0d17dc79c8',
        amount: '3000000000000000000',
        status: 'PENDING_APPROVAL',
      },
    });

    const req = await approvalService.createApprovalRequest({
      intent,
      policyVersionId: policyVersion.id,
      requiredQuorum: 2,
    });

    const rejectVote = await approvalService.recordDecision({
      requestId: req.id,
      userId: approver1Id,
      decision: 'REJECTED',
      comment: 'Suspicious recipient address pattern',
    });

    assert.equal(rejectVote.status, 'REJECTED');
    assert.equal(rejectVote.approved, false);

    const updatedIntent = await prisma.transactionIntent.findUnique({ where: { id: intent.id } });
    assert.equal(updatedIntent.status, 'REJECTED');
  });

  test('6. Invalidation: Modifying transaction intent after request creation rejects approval', async () => {
    const intent = await prisma.transactionIntent.create({
      data: {
        tenantId: tenant.id,
        vaultAccountId: vault.id,
        sourceWalletId: wallet.id,
        apiPrincipalId: initiatorUserId,
        externalTxId: `ext-${Date.now()}-6`,
        assetId: 'ETH',
        chainKey: 'ethereum-sepolia',
        networkId: network.id,
        destinationAddress: '0x70997970c51812dc3a010c7d01b50e0d17dc79c8',
        amount: '3000000000000000000',
        status: 'PENDING_APPROVAL',
      },
    });

    const req = await approvalService.createApprovalRequest({
      intent,
      policyVersionId: policyVersion.id,
      requiredQuorum: 2,
    });

    // Tamper with intent in database (e.g. increase amount to 5 ETH)
    await prisma.transactionIntent.update({
      where: { id: intent.id },
      data: { amount: '5000000000000000000' },
    });

    await assert.rejects(
      async () => {
        await approvalService.recordDecision({
          requestId: req.id,
          userId: approver1Id,
          decision: 'APPROVED',
        });
      },
      (err) => {
        assert.ok(err instanceof ApprovalIntentMismatchError);
        return true;
      }
    );
  });
});
