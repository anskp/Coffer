/**
 * @file routes/deposits.routes.js
 * @description EVM Deposit Tracking, Confirmation Progression & Wallet Balances.
 * COFFER Part 3 Section 7, 8, 15.3 & Revision 1.1
 */

import express from 'express';
import { prisma } from '../../db.js';
import { rpcClient } from '../../services/network/rpcClient.js';
import { networkRegistry } from '../../services/network/networkRegistry.js';

export const depositsRouter = express.Router();

/**
 * GET /v1/deposits
 * List all detected and confirmed deposits
 */
depositsRouter.get(['/deposits', '/v1/deposits'], async (req, res, next) => {
  try {
    const { networkId, walletId, status, limit = 50 } = req.query;
    const where = {};

    if (networkId) {
      const net = await networkRegistry.getNetwork(networkId).catch(() => null);
      where.networkId = net ? net.id : networkId;
    }
    if (walletId) where.walletId = String(walletId);
    if (status) where.status = String(status).toUpperCase();

    const deposits = await prisma.deposit.findMany({
      where,
      include: {
        network: true,
        wallet: true,
      },
      orderBy: { createdAt: 'desc' },
      take: Number(limit),
    });

    res.json({
      deposits: deposits.map((d) => ({
        id: d.id,
        networkCode: d.network.networkCode,
        chainId: d.network.chainId.toString(),
        walletId: d.walletId,
        address: d.address,
        txHash: d.txHash,
        txIndex: d.txIndex,
        blockNumber: d.blockNumber.toString(),
        blockHash: d.blockHash,
        fromAddress: d.fromAddress,
        amountWei: d.amount,
        confirmations: d.confirmations,
        status: d.status,
        reorgEvidence: d.reorgEvidence,
        detectedAt: d.createdAt.toISOString(),
      })),
      total: deposits.length,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /v1/deposits/:depositId
 * Get deposit details by ID
 */
depositsRouter.get(['/deposits/:depositId', '/v1/deposits/:depositId'], async (req, res, next) => {
  try {
    const { depositId } = req.params;
    const deposit = await prisma.deposit.findUnique({
      where: { id: depositId },
      include: {
        network: true,
        wallet: true,
      },
    });

    if (!deposit) {
      return res.status(404).json({ error: 'DepositNotFoundError', message: `Deposit ${depositId} not found` });
    }

    res.json({
      id: deposit.id,
      networkCode: deposit.network.networkCode,
      chainId: deposit.network.chainId.toString(),
      walletId: deposit.walletId,
      address: deposit.address,
      txHash: deposit.txHash,
      txIndex: deposit.txIndex,
      blockNumber: deposit.blockNumber.toString(),
      blockHash: deposit.blockHash,
      fromAddress: deposit.fromAddress,
      amountWei: deposit.amount,
      confirmations: deposit.confirmations,
      status: deposit.status,
      reorgEvidence: deposit.reorgEvidence,
      detectedAt: deposit.createdAt.toISOString(),
      updatedAt: deposit.updatedAt.toISOString(),
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /v1/wallets/:walletId/deposits
 * List deposits for a specific wallet
 */
depositsRouter.get(['/wallets/:walletId/deposits', '/v1/wallets/:walletId/deposits'], async (req, res, next) => {
  try {
    const { walletId } = req.params;
    const { networkId } = req.query;

    const where = { walletId };
    if (networkId) {
      const net = await networkRegistry.getNetwork(networkId).catch(() => null);
      where.networkId = net ? net.id : networkId;
    }

    const deposits = await prisma.deposit.findMany({
      where,
      include: { network: true },
      orderBy: { createdAt: 'desc' },
    });

    res.json({
      walletId,
      deposits: deposits.map((d) => ({
        id: d.id,
        networkCode: d.network.networkCode,
        chainId: d.network.chainId.toString(),
        address: d.address,
        txHash: d.txHash,
        amountWei: d.amount,
        blockNumber: d.blockNumber.toString(),
        confirmations: d.confirmations,
        status: d.status,
      })),
      total: deposits.length,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /v1/wallets/:walletId/balances
 * List observed balances and freshness per network for a wallet
 */
depositsRouter.get(['/wallets/:walletId/balances', '/v1/wallets/:walletId/balances'], async (req, res, next) => {
  try {
    const { walletId } = req.params;
    const { networkId } = req.query;

    const wallet = await prisma.wallet.findUnique({
      where: { id: walletId },
      include: { addresses: true },
    });

    if (!wallet) {
      return res.status(404).json({ error: 'WalletNotFoundError', message: `Wallet ${walletId} not found` });
    }

    let networks = await networkRegistry.listNetworks();
    if (networkId) {
      networks = networks.filter((n) => n.id === networkId || n.networkCode === networkId);
    }

    const balances = [];
    for (const net of networks) {
      const addrRecord = wallet.addresses.find((a) => a.networkId === net.id) || wallet.addresses[0];
      const address = addrRecord ? addrRecord.address : null;

      let rpcBalanceWei = '0';
      let rpcFreshness = 'UNKNOWN';

      if (address) {
        try {
          const rpcBal = await rpcClient.getBalance(net.id, address);
          rpcBalanceWei = rpcBal.toString();
          rpcFreshness = 'FRESH';
        } catch {
          rpcFreshness = 'UNAVAILABLE';
        }
      }

      // Read snapshot if exists
      const snapshot = address
        ? await prisma.balanceSnapshot.findUnique({
            where: {
              networkId_walletId_address: {
                networkId: net.id,
                walletId,
                address,
              },
            },
          })
        : null;

      balances.push({
        networkId: net.id,
        networkCode: net.networkCode,
        chainId: net.chainId.toString(),
        nativeAssetSymbol: net.nativeAssetSymbol,
        address,
        totalBalanceWei: snapshot ? snapshot.totalBalance : rpcBalanceWei,
        spendableBalanceWei: snapshot ? snapshot.spendableBalance : rpcBalanceWei,
        pendingSpendWei: snapshot ? snapshot.pendingSpend : '0',
        freshness: snapshot ? snapshot.freshness : rpcFreshness,
        lastObservedAt: snapshot ? snapshot.lastObservedAt.toISOString() : new Date().toISOString(),
      });
    }

    res.json({
      walletId,
      balances,
    });
  } catch (err) {
    next(err);
  }
});

