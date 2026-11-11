/**
 * @file routes/fireblocks/wallets.js
 * @description Fireblocks v2 compatible External, Internal, and Contract Wallet endpoints.
 */

import express from 'express';
import { prisma } from '../../db.js';

export const walletsRouter = express.Router();

/**
 * GET /v1/external_wallets
 */
walletsRouter.get(['/external_wallets', '/v1/external_wallets'], async (req, res, next) => {
  try {
    const list = await prisma.whitelistedAddress.findMany({
      where: { tenantId: req.tenantId },
    });
    res.json(list.map((w) => ({
      id: w.id,
      name: w.label || 'Whitelisted Address',
      customerRefId: null,
      assets: [{ id: w.assetId, address: w.address, tag: w.tag, status: w.status }],
    })));
  } catch (err) {
    next(err);
  }
});

/**
 * POST /v1/external_wallets
 */
walletsRouter.post(['/external_wallets', '/v1/external_wallets'], async (req, res, next) => {
  try {
    const { name, customerRefId } = req.body;
    const entry = await prisma.whitelistedAddress.create({
      data: {
        tenantId: req.tenantId,
        label: name || 'External Wallet',
        address: '0x' + '00'.repeat(20),
        assetId: 'ETH',
        chainKey: 'ETH_SEPOLIA',
        status: 'ACTIVE',
      },
    });

    res.status(201).json({
      id: entry.id,
      name: entry.label,
      customerRefId: customerRefId || null,
      assets: [],
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /v1/external_wallets/:walletId
 */
walletsRouter.get(['/external_wallets/:walletId', '/v1/external_wallets/:walletId'], async (req, res, next) => {
  try {
    const entry = await prisma.whitelistedAddress.findUnique({
      where: { id: req.params.walletId },
    });
    if (!entry) return res.status(404).json({ message: 'External wallet not found', code: 40405 });
    res.json({
      id: entry.id,
      name: entry.label,
      assets: [{ id: entry.assetId, address: entry.address, status: entry.status }],
    });
  } catch (err) {
    next(err);
  }
});

/**
 * DELETE /v1/external_wallets/:walletId
 */
walletsRouter.delete(['/external_wallets/:walletId', '/v1/external_wallets/:walletId'], async (req, res, next) => {
  try {
    await prisma.whitelistedAddress.delete({ where: { id: req.params.walletId } });
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /v1/internal_wallets
 */
walletsRouter.get(['/internal_wallets', '/v1/internal_wallets'], async (req, res, next) => {
  try {
    const vaults = await prisma.vaultAccount.findMany({
      where: { tenantId: req.tenantId },
      include: {
        wallets: {
          include: { addresses: true, balances: true },
        },
      },
    });
    res.json(vaults.map((v) => ({
      id: v.id,
      name: v.name,
      assets: v.wallets.map((w) => ({
        id: w.assetId,
        address: w.addresses[0]?.address,
        balance: w.balances?.total || '0',
      })),
    })));
  } catch (err) {
    next(err);
  }
});

/**
 * GET /v1/contracts
 */
walletsRouter.get(['/contracts', '/v1/contracts'], (req, res) => {
  res.json([]);
});
