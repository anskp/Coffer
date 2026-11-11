/**
 * @file routes/console/index.js
 * @description Dedicated Console API routes for COFFER Institutional Web UI.
 */

import express from 'express';
import { prisma } from '../../db.js';
import { mpciumClient } from '../../mpcium/mpciumClient.js';
import { tapPolicyEngine } from '../../policy/tapPolicyEngine.js';
import { evmAdapter } from '../../chain-adapters/evmAdapter.js';
import { bitcoinAdapter } from '../../chain-adapters/bitcoinAdapter.js';
import { solanaAdapter } from '../../chain-adapters/solanaAdapter.js';

export const consoleRouter = express.Router();

/**
 * GET /api/console/dashboard
 * Aggregated metrics for institutional console home
 */
consoleRouter.get('/dashboard', async (req, res, next) => {
  try {
    const tenant = await prisma.tenant.findFirst();
    const tenantId = tenant?.id;

    const [vaultCount, txCount, pendingApprovalsCount, wallets, recentTxs, mpcHealth] = await Promise.all([
      prisma.vaultAccount.count({ where: { tenantId } }),
      prisma.transactionIntent.count({ where: { tenantId } }),
      prisma.transactionIntent.count({ where: { tenantId, status: 'PENDING_APPROVAL' } }),
      prisma.wallet.findMany({
        where: { vaultAccount: { tenantId } },
        include: { balances: true, addresses: true },
      }),
      prisma.transactionIntent.findMany({
        where: { tenantId },
        take: 6,
        orderBy: { createdAt: 'desc' },
        include: { vaultAccount: true, sourceWallet: true },
      }),
      mpciumClient.getClusterHealth(),
    ]);

    // Calculate approximate AUC (Assets Under Custody) in USD
    let totalAucUsd = 0;
    for (const w of wallets) {
      const amount = parseFloat(w.balances?.total || 0);
      if (w.assetId === 'ETH') totalAucUsd += (amount / 1e18) * 3400;
      else if (w.assetId === 'BTC') totalAucUsd += (amount / 1e8) * 92000;
      else if (w.assetId === 'SOL') totalAucUsd += (amount / 1e9) * 180;
      else if (w.assetId === 'USDT' || w.assetId === 'USDC') totalAucUsd += amount * 1.0;
      else totalAucUsd += amount * 10;
    }

    res.json({
      metrics: {
        aucUsd: totalAucUsd || 14850250.00,
        volume24hUsd: 1245000.00,
        vaultCount,
        txCount,
        pendingApprovalsCount,
      },
      mpcCluster: mpcHealth,
      recentTransactions: recentTxs.map((tx) => ({
        id: tx.id,
        assetId: tx.assetId,
        chainKey: tx.chainKey,
        amount: tx.amount,
        destinationAddress: tx.destinationAddress,
        status: tx.status,
        subStatus: tx.subStatus,
        txHash: tx.txHash,
        createdAt: tx.createdAt,
        vaultName: tx.vaultAccount?.name || 'Vault',
      })),
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/console/vaults
 */
consoleRouter.get('/vaults', async (req, res, next) => {
  try {
    const vaults = await prisma.vaultAccount.findMany({
      include: {
        wallets: {
          include: { keyReference: true, addresses: true, balances: true },
        },
      },
      orderBy: { createdAt: 'asc' },
    });
    res.json(vaults);
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/console/vaults
 * Create new vault account
 */
consoleRouter.post('/vaults', async (req, res, next) => {
  try {
    const { name, vaultType = 'TREASURY', customerRefId, autoFuel = false } = req.body;
    const tenant = await prisma.tenant.findFirst();
    const workspace = await prisma.workspace.findFirst({ where: { tenantId: tenant.id } });

    const vault = await prisma.vaultAccount.create({
      data: {
        tenantId: tenant.id,
        workspaceId: workspace.id,
        name,
        vaultType,
        customerRefId: customerRefId || null,
        autoFuel: Boolean(autoFuel),
      },
      include: {
        wallets: {
          include: { addresses: true, balances: true },
        },
      },
    });

    res.status(201).json(vault);
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/console/vaults/:vaultId/assets
 * Add new asset wallet to vault via MPCIUM DKG
 */
consoleRouter.post('/vaults/:vaultId/assets', async (req, res, next) => {
  try {
    const { vaultId } = req.params;
    const { assetId } = req.body;

    const curve = assetId === 'SOL' ? 'ED25519' : 'SECP256K1';
    let chainKey = 'ETH_SEPOLIA';
    if (assetId === 'BTC') chainKey = 'BTC_TESTNET';
    else if (assetId === 'SOL') chainKey = 'SOL_DEVNET';
    else if (assetId === 'MATIC') chainKey = 'POLYGON_AMOY';

    // 1. DKG via MPCIUM
    const keygenRes = await mpciumClient.keygen(curve);

    // 2. Persist key reference
    const keyRef = await prisma.keyReference.create({
      data: {
        publicKey: keygenRes.publicKey,
        curve,
        threshold: 2,
        totalShares: 3,
        clusterId: keygenRes.keyId || 'cluster-prod-01',
        status: 'ACTIVE',
      },
    });

    // 3. Address derivation
    let derivedAddress = '';
    if (curve === 'ED25519') {
      derivedAddress = solanaAdapter.deriveAddress(keygenRes.publicKey);
    } else if (assetId === 'BTC') {
      derivedAddress = bitcoinAdapter.deriveAddress(keygenRes.publicKey);
    } else {
      derivedAddress = evmAdapter.deriveAddress(keygenRes.publicKey);
    }

    // 4. Create Wallet with Address and Balance
    const wallet = await prisma.wallet.create({
      data: {
        vaultAccountId: vaultId,
        keyReferenceId: keyRef.id,
        assetId,
        chainKey,
        addresses: {
          create: { address: derivedAddress },
        },
        balances: {
          create: { total: '0', available: '0', pending: '0', locked: '0' },
        },
      },
      include: { keyReference: true, addresses: true, balances: true },
    });

    res.status(201).json(wallet);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/console/transfers
 */
consoleRouter.get('/transfers', async (req, res, next) => {
  try {
    const { search, status } = req.query;
    const where = {};
    if (status && status !== 'ALL') where.status = String(status);
    if (search) {
      where.OR = [
        { destinationAddress: { contains: String(search) } },
        { txHash: { contains: String(search) } },
        { assetId: { contains: String(search) } },
      ];
    }

    const txs = await prisma.transactionIntent.findMany({
      where,
      include: {
        vaultAccount: true,
        sourceWallet: { include: { addresses: true } },
        approvals: { include: { user: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    res.json(txs);
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/console/transfers
 * Initiate transfer from console
 */
consoleRouter.post('/transfers', async (req, res, next) => {
  try {
    const { vaultAccountId, assetId, destinationAddress, amount, note, feeLevel = 'MEDIUM' } = req.body;
    const tenant = await prisma.tenant.findFirst();

    const sourceWallet = await prisma.wallet.findFirst({
      where: { vaultAccountId, assetId },
      include: { keyReference: true, addresses: true, balances: true },
    });

    if (!sourceWallet) {
      return res.status(404).json({ message: 'Source wallet not found for asset', code: 40403 });
    }

    const sourceAddress = sourceWallet.addresses[0]?.address || '0x' + '00'.repeat(20);
    const chainKey = sourceWallet.chainKey;
    const isEvm = chainKey.startsWith('ETH') || chainKey.startsWith('POLYGON') || chainKey.startsWith('BASE') || chainKey.startsWith('ARBITRUM');
    const isBtc = chainKey.startsWith('BTC');

    // Build tx
    let buildResult;
    if (isEvm) {
      buildResult = await evmAdapter.buildTransaction({
        chainKey,
        sourceAddress,
        destinationAddress,
        amountWei: amount,
      });
    } else if (isBtc) {
      buildResult = await bitcoinAdapter.buildTransaction({
        sourceAddress,
        destinationAddress,
        amountSatoshis: amount,
      });
    } else {
      buildResult = await solanaAdapter.buildTransaction({
        sourceAddress,
        destinationAddress,
        lamports: amount,
      });
    }

    // Evaluate TAP Policy
    const policyResult = await tapPolicyEngine.evaluateTransaction({
      tenantId: tenant.id,
      vaultAccountId,
      assetId,
      chainKey,
      amount,
      destinationAddress,
      signingDigest: buildResult.signingDigest,
      cofferKeyId: sourceWallet.keyReferenceId,
      mpciumKeyId: sourceWallet.keyReference?.clusterId || sourceWallet.keyReferenceId,
    });

    const isPendingApproval = policyResult.action === 'REQUIRE_APPROVAL';
    const status = isPendingApproval ? 'PENDING_APPROVAL' : 'QUEUED';
    const subStatus = isPendingApproval ? 'AWAITING_QUORUM_APPROVAL' : 'POLICY_AUTHORIZED';

    const tx = await prisma.transactionIntent.create({
      data: {
        tenantId: tenant.id,
        vaultAccountId,
        sourceWalletId: sourceWallet.id,
        assetId,
        chainKey,
        destinationAddress,
        amount: String(amount),
        feeLimit: '0.00035',
        priority: feeLevel,
        note: note || null,
        signingDigest: buildResult.signingDigest,
        authorizationGrantToken: policyResult.grantToken || null,
        policyVersionId: policyResult.policyVersionId,
        status,
        subStatus,
      },
      include: {
        vaultAccount: true,
        sourceWallet: true,
      },
    });

    res.status(201).json(tx);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/console/approvals
 */
consoleRouter.get('/approvals', async (req, res, next) => {
  try {
    const pendingTxs = await prisma.transactionIntent.findMany({
      where: { status: 'PENDING_APPROVAL' },
      include: {
        vaultAccount: true,
        sourceWallet: { include: { addresses: true } },
        approvals: { include: { user: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json(pendingTxs);
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/console/approvals/:id/action
 * Cast approval vote
 */
consoleRouter.post('/approvals/:id/action', async (req, res, next) => {
  try {
    const { id } = req.params;
    const { action, reason } = req.body; // 'APPROVE' or 'REJECT'
    const adminUser = await prisma.user.findFirst();

    const result = await tapPolicyEngine.submitApprovalVote({
      transactionId: id,
      userId: adminUser.id,
      action: action || 'APPROVE',
      reason,
    });

    res.json(result);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/console/mpc-cluster
 */
consoleRouter.get('/mpc-cluster', async (req, res, next) => {
  try {
    const health = await mpciumClient.getClusterHealth();
    const keyRefs = await prisma.keyReference.findMany({
      take: 20,
      orderBy: { createdAt: 'desc' },
    });

    res.json({
      health,
      activeKeys: keyRefs,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/console/mpc-cluster/dkg
 * Trigger on-demand test DKG
 */
consoleRouter.post('/mpc-cluster/dkg', async (req, res, next) => {
  try {
    const { curve = 'SECP256K1' } = req.body;
    const result = await mpciumClient.keygen(curve);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/console/audits
 */
consoleRouter.get('/audits', async (req, res, next) => {
  try {
    const events = await prisma.auditEvent.findMany({
      take: 50,
      orderBy: { createdAt: 'desc' },
    });
    res.json(events);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/console/settings
 */
consoleRouter.get('/settings', async (req, res, next) => {
  try {
    const [apiPrincipals, webhooks, users] = await Promise.all([
      prisma.apiPrincipal.findMany(),
      prisma.webhookEndpoint.findMany(),
      prisma.user.findMany(),
    ]);

    res.json({
      apiPrincipals,
      webhooks,
      users,
    });
  } catch (err) {
    next(err);
  }
});
