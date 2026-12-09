/**
 * @file routes/fireblocks/transactions.js
 * @description Fireblocks v2 compatible Transaction lifecycle endpoints.
 */

import express from 'express';
import { prisma } from '../../db.js';
import { transformTransaction } from '../../dtos/fireblocksTransformers.js';
import { tapPolicyEngine } from '../../policy/tapPolicyEngine.js';
import { evmAdapter } from '../../chain-adapters/evmAdapter.js';
import { bitcoinAdapter } from '../../chain-adapters/bitcoinAdapter.js';
import { solanaAdapter } from '../../chain-adapters/solanaAdapter.js';
import { transactionService } from '../../services/transactions/transactionService.js';
import { requireScope } from '../../middleware/developerAuth.js';
import { toAtomicUnits } from '../../utils/units.js';

export const transactionsRouter = express.Router();

/**
 * GET /v1/transactions
 */
transactionsRouter.get(['/transactions', '/v1/transactions'], requireScope('transfers:read'), async (req, res, next) => {
  try {
    const tenantId = req.tenantId;
    const { status, assetId, limit = 50, before, after } = req.query;

    const where = { tenantId };
    if (status) where.status = String(status);
    if (assetId) where.assetId = String(assetId);

    const txs = await prisma.transactionIntent.findMany({
      where,
      include: {
        vaultAccount: true,
        sourceWallet: true,
        approvals: true,
      },
      take: Number(limit),
      orderBy: { createdAt: 'desc' },
    });

    res.json(txs.map(transformTransaction));
  } catch (err) {
    next(err);
  }
});

/**
 * POST /v1/transactions
 * Submit a transaction intent
 */
transactionsRouter.post(['/transactions', '/v1/transactions'], requireScope('transfers:create'), async (req, res, next) => {
  try {
    const tenantId = req.tenantId;
    const {
      assetId,
      source,
      destination,
      amount,
      fee,
      feeLevel = 'MEDIUM',
      note,
      externalTxId,
      extraParameters,
    } = req.body;

    let resolvedDestAddress = destination?.address || destination?.oneTimeAddress?.address;
    let destinationType = destination?.type || 'ONE_TIME_ADDRESS';
    let destinationName = destination?.name || null;

    if (!resolvedDestAddress && (destination?.type === 'VAULT_ACCOUNT' || destination?.id)) {
      const destVault = await prisma.vaultAccount.findFirst({
        where: {
          id: destination.id,
          ...(tenantId && { tenantId }),
        },
        include: {
          wallets: {
            where: { assetId },
            include: { addresses: true },
          },
        },
      });

      if (destVault?.wallets?.[0]?.addresses?.[0]?.address) {
        resolvedDestAddress = destVault.wallets[0].addresses[0].address;
        destinationType = 'VAULT_ACCOUNT';
        destinationName = destVault.name;
      }
    }

    if (!assetId || !source?.id || !resolvedDestAddress || !amount) {
      return res.status(400).json({
        message: 'Missing required parameters: assetId, source.id, destination (address or vault ID), amount',
        code: 40001,
      });
    }

    // 1. Verify source vault & wallet
    const sourceWallet = await prisma.wallet.findFirst({
      where: {
        vaultAccountId: source.id,
        assetId,
        status: 'ACTIVE',
      },
      include: { keyReference: true, vaultAccount: true, addresses: true, balances: true },
    });

    if (!sourceWallet) {
      return res.status(404).json({
        message: `Active wallet for asset ${assetId} not found in source vault ${source.id}`,
        code: 40403,
      });
    }

    const sourceAddress = sourceWallet.addresses[0]?.address || '0x' + '00'.repeat(20);
    const chainKey = sourceWallet.chainKey;
    const upperChain = (chainKey || '').toUpperCase();
    const isEvm =
      upperChain.startsWith('ETH') ||
      upperChain.startsWith('POLYGON') ||
      upperChain.startsWith('BASE') ||
      upperChain.startsWith('ARBITRUM') ||
      upperChain.startsWith('BNB') ||
      upperChain.startsWith('AVALANCHE');
    const isBtc = upperChain.startsWith('BTC') || upperChain.startsWith('BITCOIN');
    const isSol = upperChain.startsWith('SOL');

    // 2. Build transaction & compute canonical signing digest
    const amountAtomic = toAtomicUnits(amount, assetId, chainKey);
    let buildResult;
    if (isEvm) {
      buildResult = await evmAdapter.buildTransaction({
        chainKey,
        sourceAddress,
        destinationAddress: resolvedDestAddress,
        amountWei: amountAtomic,
        assetId,
      });
    } else if (isBtc) {
      buildResult = await bitcoinAdapter.buildTransaction({
        sourceAddress,
        destinationAddress: resolvedDestAddress,
        amountSatoshis: amountAtomic,
      });
    } else {
      buildResult = await solanaAdapter.buildTransaction({
        sourceAddress,
        destinationAddress: resolvedDestAddress,
        lamports: amountAtomic,
      });
    }

    const signingDigest = buildResult.signingDigest;

    // 3. Evaluate TAP Policy Engine
    const policyResult = await tapPolicyEngine.evaluateTransaction({
      tenantId,
      vaultAccountId: source.id,
      assetId,
      chainKey,
      amount,
      destinationAddress: resolvedDestAddress,
      signingDigest,
      cofferKeyId: sourceWallet.keyReferenceId,
      mpciumKeyId: sourceWallet.keyReference?.mpcKeyId || sourceWallet.keyReference?.clusterId || sourceWallet.keyReferenceId,
    });

    const isPendingApproval = policyResult.action === 'REQUIRE_APPROVAL';
    const status = isPendingApproval ? 'PENDING_APPROVAL' : 'QUEUED';
    const subStatus = isPendingApproval ? 'AWAITING_QUORUM_APPROVAL' : 'POLICY_AUTHORIZED';

    // 4. Create Transaction Intent in DB
    const txIntent = await prisma.transactionIntent.create({
      data: {
        tenantId,
        vaultAccountId: source.id,
        sourceWalletId: sourceWallet.id,
        apiPrincipalId: req.principal?.id || null,
        externalTxId: externalTxId || null,
        assetId,
        chainKey,
        destinationType,
        destinationAddress: resolvedDestAddress,
        destinationTag: destination.tag || null,
        destinationName,
        amount: String(amountAtomic),
        feeLimit: fee ? String(fee) : '0.00035',
        priority: feeLevel,
        note: note || null,
        rawPayload: buildResult.txObject ? JSON.stringify(buildResult.txObject, (_, v) => typeof v === 'bigint' ? v.toString() : v) : null,
        signingDigest,
        authorizationGrantToken: policyResult.grantToken || null,
        policyVersionId: policyResult.policyVersionId,
        status,
        subStatus,
      },
      include: {
        vaultAccount: true,
        sourceWallet: true,
        approvals: true,
      },
    });

    // 5. If requires approval, record initial pending approval requirements
    if (isPendingApproval) {
      await prisma.auditEvent.create({
        data: {
          tenantId,
          eventType: 'TAP_APPROVAL_TRIGGERED',
          entityType: 'TRANSACTION',
          entityId: txIntent.id,
          payload: {
            reason: policyResult.reason,
            requiredApprovers: policyResult.requiredApprovers,
          },
          currentHash: '0x' + Buffer.from(txIntent.id).toString('hex').padEnd(64, '0'),
        },
      });
    }

    res.status(201).json(transformTransaction(txIntent));
  } catch (err) {
    next(err);
  }
});

/**
 * GET /v1/transactions/:txId
 */
transactionsRouter.get(['/transactions/:txId', '/v1/transactions/:txId'], async (req, res, next) => {
  try {
    const { txId } = req.params;
    const tx = await prisma.transactionIntent.findUnique({
      where: { id: txId },
      include: {
        vaultAccount: true,
        sourceWallet: true,
        approvals: true,
      },
    });

    if (!tx) {
      return res.status(404).json({ message: `Transaction ${txId} not found`, code: 40404 });
    }

    res.json(transformTransaction(tx));
  } catch (err) {
    next(err);
  }
});

/**
 * POST /v1/transactions/:txId/cancel
 */
transactionsRouter.post(['/transactions/:txId/cancel', '/v1/transactions/:txId/cancel'], async (req, res, next) => {
  try {
    const { txId } = req.params;
    const tx = await prisma.transactionIntent.findUnique({ where: { id: txId } });

    if (!tx) {
      return res.status(404).json({ message: 'Transaction not found', code: 40404 });
    }

    if (['COMPLETED', 'BROADCASTING', 'SUBMITTED'].includes(tx.status)) {
      return res.status(400).json({
        message: `Cannot cancel transaction in ${tx.status} state`,
        code: 40005,
      });
    }

    const updated = await prisma.transactionIntent.update({
      where: { id: txId },
      data: { status: 'CANCELLED', subStatus: 'CANCELLED_BY_USER' },
    });

    res.json({ success: true, transactionId: updated.id, status: 'CANCELLED' });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /v1/transactions/:txId/approve
 */
transactionsRouter.post(['/transactions/:txId/approve', '/v1/transactions/:txId/approve'], requireScope('transfers:approve'), async (req, res, next) => {
  try {
    const { txId } = req.params;
    const approverUserId = req.userId || req.user?.id || req.principal?.id || 'admin-user';
    const comment = req.body?.comment || 'Approved via API';

    const result = await transactionService.approveTransaction(txId, approverUserId, comment);
    res.json({
      success: true,
      transactionId: txId,
      status: result.status,
      quorumMet: result.quorumMet,
      result,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /v1/transactions/:txId/reject
 */
transactionsRouter.post(['/transactions/:txId/reject', '/v1/transactions/:txId/reject'], requireScope('transfers:approve'), async (req, res, next) => {
  try {
    const { txId } = req.params;
    const approverUserId = req.userId || req.user?.id || req.principal?.id || 'admin-user';
    const comment = req.body?.comment || req.body?.reason || 'Rejected via API';

    const result = await transactionService.rejectTransaction(txId, approverUserId, comment);
    res.json({
      success: true,
      transactionId: txId,
      status: 'REJECTED',
      result,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /v1/transactions/:txId/drop
 */
transactionsRouter.post(['/transactions/:txId/drop', '/v1/transactions/:txId/drop'], async (req, res, next) => {
  try {
    const { txId } = req.params;
    await prisma.transactionIntent.update({
      where: { id: txId },
      data: { status: 'CANCELLED', subStatus: 'DROPPED_BY_ADMIN' },
    });
    res.json({ success: true, transactionId: txId, status: 'CANCELLED' });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /v1/transactions/:txId/freeze
 */
transactionsRouter.post(['/transactions/:txId/freeze', '/v1/transactions/:txId/freeze'], async (req, res, next) => {
  try {
    const { txId } = req.params;
    await prisma.transactionIntent.update({
      where: { id: txId },
      data: { status: 'BLOCKED', subStatus: 'EMERGENCY_FROZEN' },
    });
    res.json({ success: true, transactionId: txId, status: 'BLOCKED' });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /v1/transactions/:txId/unfreeze
 */
transactionsRouter.post(['/transactions/:txId/unfreeze', '/v1/transactions/:txId/unfreeze'], async (req, res, next) => {
  try {
    const { txId } = req.params;
    await prisma.transactionIntent.update({
      where: { id: txId },
      data: { status: 'QUEUED', subStatus: 'UNFROZEN_RESUMED' },
    });
    res.json({ success: true, transactionId: txId, status: 'QUEUED' });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /v1/transactions/validate_address
 */
transactionsRouter.post(['/transactions/validate_address', '/v1/transactions/validate_address'], async (req, res, next) => {
  try {
    const { assetId, address } = req.body;
    let isValid = false;

    if (assetId === 'SOL') {
      isValid = typeof address === 'string' && address.length >= 32 && address.length <= 44;
    } else if (assetId === 'BTC') {
      isValid = typeof address === 'string' && (address.startsWith('1') || address.startsWith('3') || address.startsWith('bc1') || address.startsWith('tb1'));
    } else {
      // EVM
      isValid = typeof address === 'string' && /^0x[a-fA-F0-9]{40}$/.test(address);
    }

    res.json({
      isValid,
      isActive: true,
      requiresTag: ['XRP', 'XLM', 'EOS'].includes(assetId),
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /v1/transactions/:txId/preflight
 * Part 3: Execute preflight checks before signing
 */
transactionsRouter.post(['/transactions/:txId/preflight', '/v1/transactions/:txId/preflight'], async (req, res, next) => {
  try {
    const { txId } = req.params;
    const { transactionService } = await import('../../services/transactions/transactionService.js');
    const result = await transactionService.runPreflight(txId);
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.name || 'PreflightError', message: err.message });
  }
});

/**
 * POST /v1/transactions/:txId/fee-quote
 * Part 3: Generate live fee quote and max spendable calculation
 */
transactionsRouter.post(['/transactions/:txId/fee-quote', '/v1/transactions/:txId/fee-quote'], async (req, res, next) => {
  try {
    const { txId } = req.params;
    const { txType = 2 } = req.body;
    const { transactionService } = await import('../../services/transactions/transactionService.js');
    const quote = await transactionService.getFeeQuote(txId, Number(txType));
    res.json(quote);
  } catch (err) {
    res.status(400).json({ error: err.name || 'FeeQuoteError', message: err.message });
  }
});

/**
 * POST /v1/transactions/:txId/submit
 * Part 3: Authorize signing via Signer Gateway and broadcast to EVM network
 */
transactionsRouter.post(['/transactions/:txId/submit', '/v1/transactions/:txId/submit'], async (req, res, next) => {
  try {
    const { txId } = req.params;
    const { transactionService } = await import('../../services/transactions/transactionService.js');
    const result = await transactionService.submitTransaction(txId);
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.name || 'SubmitError', message: err.message });
  }
});

/**
 * GET /v1/transactions/:txId/history
 * Part 3: Retrieve immutable state transition history and cryptographic evidence
 */
transactionsRouter.get(['/transactions/:txId/history', '/v1/transactions/:txId/history'], async (req, res, next) => {
  try {
    const { txId } = req.params;
    const transitions = await prisma.transactionStateTransition.findMany({
      where: { intentId: txId },
      orderBy: { transitionedAt: 'asc' },
    });
    res.json({ intentId: txId, transitions });
  } catch (err) {
    next(err);
  }
});

