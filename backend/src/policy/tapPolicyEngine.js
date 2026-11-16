/**
 * @file policy/tapPolicyEngine.js
 * @description Institutional Transaction Authorization Policy (TAP) Engine.
 * Evaluates dual-control quorum rules, destination whitelists, and issues cryptographic Authorization Grants.
 */

import { prisma } from '../db.js';
import { grantValidator } from '../mpcium/grantValidator.js';

export class TapPolicyEngine {
  /**
   * Evaluate a transaction against active TAP policy rules
   */
  async evaluateTransaction({
    tenantId,
    vaultAccountId,
    assetId,
    chainKey,
    amount,
    destinationAddress,
    signingDigest,
    cofferKeyId,
    mpciumKeyId,
  }) {
    // 1. Fetch active policy for tenant
    const policy = await prisma.policy.findFirst({
      where: { tenantId, status: 'ACTIVE' },
      include: {
        versions: {
          orderBy: { versionNumber: 'desc' },
          take: 1,
        },
      },
    });

    const activeVersion = policy?.versions[0];
    const rules = Array.isArray(activeVersion?.rulesJson) ? activeVersion.rulesJson : [];

    let requiresApproval = false;
    let requiredApproverCount = 1;
    let allowedRoles = ['ADMIN', 'SIGNER'];
    let decisionReason = 'Auto-approved by default policy';
    const triggeredRules = [];

    // Parse amount to rough USD value for policy check
    const numericAmount = parseFloat(amount) || 0;
    // Normalized amount calculation (e.g. if ETH or BTC)
    const isHighValue = numericAmount > 10.0; // Over 10 native units requires dual approval

    for (const rule of rules) {
      if (rule.type === 'AMOUNT_THRESHOLD') {
        if (isHighValue || (rule.thresholdUSD && numericAmount >= rule.thresholdUSD)) {
          requiresApproval = true;
          requiredApproverCount = rule.requiredApprovers || 2;
          if (rule.roles) allowedRoles = rule.roles;
          decisionReason = `Exceeds amount threshold (${rule.thresholdUSD || 10} units). Requires ${requiredApproverCount} dual-control approvals.`;
          triggeredRules.push(rule.id || 'AMOUNT_THRESHOLD');
        }
      }

      if (rule.type === 'DESTINATION_ALLOWLIST' && rule.enforceAllowlist) {
        // Check if destination is whitelisted or internal
        const isWhitelisted = await prisma.whitelistedAddress.findFirst({
          where: { tenantId, address: destinationAddress, status: 'ACTIVE' },
        });

        const isInternalWallet = await prisma.walletAddress.findFirst({
          where: { address: destinationAddress },
        });

        if (!isWhitelisted && !isInternalWallet) {
          // If strict allowlist only, require secondary approval or deny
          requiresApproval = true;
          requiredApproverCount = Math.max(requiredApproverCount, 2);
          decisionReason = 'Destination address is not on institutional allowlist; mandatory 2-signer quorum required.';
          triggeredRules.push('NON_ALLOWLIST_DESTINATION');
        }
      }
    }

    if (requiresApproval) {
      return {
        action: 'REQUIRE_APPROVAL',
        reason: decisionReason,
        policyVersionId: activeVersion?.id || null,
        policyVersionNumber: activeVersion?.versionNumber || 1,
        requiredApprovers: requiredApproverCount,
        allowedRoles,
        triggeredRules,
      };
    }

    // Auto-approved: Generate cryptographic Authorization Grant
    const signingAlgorithm = chainKey.startsWith('SOL') ? 'EDDSA_ED25519' : 'ECDSA_SECP256K1';
    const grant = await grantValidator.createGrant({
      cofferKeyId,
      mpciumKeyId,
      chainKey,
      signingDigest,
      signingAlgorithm,
      approvalReference: `auto-${Date.now()}`,
      policyVersion: activeVersion?.versionNumber || 1,
    });

    return {
      action: 'ALLOW',
      reason: 'Compliant with policy rules; authorization grant generated',
      policyVersionId: activeVersion?.id || null,
      policyVersionNumber: activeVersion?.versionNumber || 1,
      grantToken: grant.rawToken,
    };
  }

  /**
   * Submit an approval vote by an authorized user
   */
  async submitApprovalVote({ transactionId, userId, action, reason }) {
    const tx = await prisma.transactionIntent.findUnique({
      where: { id: transactionId },
      include: { approvals: true, sourceWallet: { include: { keyReference: true } } },
    });

    if (!tx) throw new Error('Transaction intent not found');
    if (tx.status !== 'PENDING_APPROVAL') {
      throw new Error(`Transaction is not pending approval (current status: ${tx.status})`);
    }

    // Record approval vote
    await prisma.transactionApproval.create({
      data: {
        intentId: transactionId,
        userId,
        decision: action === 'APPROVE' ? 'APPROVED' : 'REJECTED',
        digestBound: tx.signingDigest || '0x' + '00'.repeat(32),
        comment: reason || null,
      },
    });

    if (action === 'REJECT') {
      await prisma.transactionIntent.update({
        where: { id: transactionId },
        data: {
          status: 'REJECTED',
          subStatus: 'REJECTED_BY_OPERATOR',
        },
      });
      return { status: 'REJECTED', txId: transactionId };
    }

    // Check if quorum count reached
    const approvals = await prisma.transactionApproval.findMany({
      where: { intentId: transactionId, decision: 'APPROVED' },
    });

    const requiredApprovers = 2; // Institutional quorum
    if (approvals.length >= requiredApprovers) {
      // Quorum satisfied: Issue Authorization Grant
      const chainKey = tx.chainKey;
      const signingAlgorithm = chainKey.startsWith('SOL') ? 'EDDSA_ED25519' : 'ECDSA_SECP256K1';
      const cofferKeyId = tx.sourceWallet?.keyReferenceId || 'key-ref-default';
      const mpciumKeyId = tx.sourceWallet?.keyReference?.mpcKeyId || tx.sourceWallet?.keyReference?.clusterId || cofferKeyId;

      const grant = await grantValidator.createGrant({
        cofferKeyId,
        mpciumKeyId,
        tenantId: tx.tenantId,
        chainKey,
        signingDigest: tx.signingDigest || '0x' + '00'.repeat(32),
        signingAlgorithm,
        approvalReference: `quorum-met-${transactionId}`,
        policyVersion: tx.policyVersionId || 1,
      });

      await prisma.transactionIntent.update({
        where: { id: transactionId },
        data: {
          status: 'QUEUED',
          subStatus: 'QUORUM_APPROVED',
          authorizationGrantToken: grant.rawToken,
        },
      });

      return { status: 'APPROVED', quorumMet: true, grantToken: grant.rawToken };
    }

    return {
      status: 'PENDING_APPROVAL',
      currentApprovals: approvals.length,
      requiredApprovers,
    };
  }
}

export const tapPolicyEngine = new TapPolicyEngine();
