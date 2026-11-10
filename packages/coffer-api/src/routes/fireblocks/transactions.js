/**
 * @file routes/fireblocks/transactions.js
 * @description Implements Fireblocks Transactions Management endpoints (P0 Wave).
 */

import { Router } from 'express';
import crypto from 'node:crypto';
import { transformTransaction } from '../../dtos/fireblocksTransformers.js';

export function createTransactionsRouter(prismaClient, signerProvider) {
  const router = Router();

  // POST /transactions - Create a new transaction
  router.post('/', async (req, res, next) => {
    try {
      const {
        assetId,
        source,
        destination,
        amount,
        feeLevel = 'MEDIUM',
        maxFee,
        externalTxId,
        note,
      } = req.body;

      const tenantId = req.tenantId || 'ten_default';
      const apiPrincipalId = req.apiPrincipal ? req.apiPrincipal.id : null;

      if (!assetId || !source || !destination || !amount) {
        return res.status(400).json({
          message: 'Missing required fields: assetId, source, destination, amount',
          code: 1009,
          subCode: 1,
        });
      }

      // Check external transaction ID idempotency
      if (externalTxId && prismaClient) {
        const existing = await prismaClient.transactionIntent.findUnique({
          where: { tenantId_externalTxId: { tenantId, externalTxId } },
        });
        if (existing) {
          return res.status(409).json({
            message: `Transaction with externalTxId ${externalTxId} already exists`,
            code: 1010,
            subCode: 0,
          });
        }
      }

      const vaultAccountId = source.id;
      const destinationAddress = destination.address || (destination.oneTimeAddress && destination.oneTimeAddress.address);

      let intent;
      if (prismaClient) {
        // Find source wallet
        const sourceWallet = await prismaClient.wallet.findFirst({
          where: { vaultAccountId, assetId: assetId.toUpperCase() },
        });

        if (!sourceWallet) {
          return res.status(404).json({
            message: `Asset ${assetId} not found in vault account ${vaultAccountId}`,
            code: 1011,
            subCode: 0,
          });
        }

        // Create transaction intent
        intent = await prismaClient.transactionIntent.create({
          data: {
            tenantId,
            vaultAccountId,
            sourceWalletId: sourceWallet.id,
            externalTxId: externalTxId || null,
            apiPrincipalId,
            assetId: assetId.toUpperCase(),
            chainKey: sourceWallet.chainKey,
            destinationAddress: destinationAddress || '0x0000000000000000000000000000000000000000',
            amount: String(amount),
            feeLimit: maxFee ? String(maxFee) : null,
            priority: feeLevel.toUpperCase(),
            status: 'CREATED',
          },
          include: { vaultAccount: true },
        });
      } else {
        intent = {
          id: `tx_${Date.now()}`,
          externalTxId,
          assetId,
          vaultAccountId,
          destinationAddress,
          amount: String(amount),
          status: 'CREATED',
          createdAt: new Date(),
          updatedAt: new Date(),
        };
      }

      res.status(201).json({
        id: intent.id,
        status: 'SUBMITTED',
      });
    } catch (err) {
      next(err);
    }
  });

  // GET /transactions - List transactions
  router.get('/', async (req, res, next) => {
    try {
      const tenantId = req.tenantId || 'ten_default';
      const limit = Math.min(parseInt(req.query.limit || '100', 10), 500);

      let transactions = [];
      if (prismaClient) {
        transactions = await prismaClient.transactionIntent.findMany({
          where: { tenantId },
          take: limit,
          include: { vaultAccount: true },
          orderBy: { createdAt: 'desc' },
        });
      }

      res.json(transactions.map(transformTransaction));
    } catch (err) {
      next(err);
    }
  });

  // GET /transactions/:txId - Get a single transaction by ID
  router.get('/:txId', async (req, res, next) => {
    try {
      const { txId } = req.params;
      const tenantId = req.tenantId || 'ten_default';

      let intent = null;
      if (prismaClient) {
        intent = await prismaClient.transactionIntent.findFirst({
          where: { id: txId, tenantId },
          include: { vaultAccount: true },
        });
      }

      if (!intent) {
        return res.status(404).json({ message: `Transaction ${txId} not found`, code: 1012, subCode: 0 });
      }

      res.json(transformTransaction(intent));
    } catch (err) {
      next(err);
    }
  });

  // GET /transactions/external_tx_id/:externalTxId
  router.get('/external_tx_id/:externalTxId', async (req, res, next) => {
    try {
      const { externalTxId } = req.params;
      const tenantId = req.tenantId || 'ten_default';

      let intent = null;
      if (prismaClient) {
        intent = await prismaClient.transactionIntent.findUnique({
          where: { tenantId_externalTxId: { tenantId, externalTxId } },
          include: { vaultAccount: true },
        });
      }

      if (!intent) {
        return res.status(404).json({ message: `Transaction with externalTxId ${externalTxId} not found`, code: 1012, subCode: 0 });
      }

      res.json(transformTransaction(intent));
    } catch (err) {
      next(err);
    }
  });

  // POST /transactions/:txId/cancel
  router.post('/:txId/cancel', async (req, res, next) => {
    try {
      const { txId } = req.params;
      if (prismaClient) {
        await prismaClient.transactionIntent.update({
          where: { id: txId },
          data: { status: 'CANCELLED' },
        });
      }
      res.json({ success: true });
    } catch (err) {
      next(err);
    }
  });

  // POST /transactions/:txId/freeze
  router.post('/:txId/freeze', async (req, res, next) => {
    try {
      const { txId } = req.params;
      if (prismaClient) {
        await prismaClient.transactionIntent.update({
          where: { id: txId },
          data: { status: 'BLOCKED' },
        });
      }
      res.json({ success: true });
    } catch (err) {
      next(err);
    }
  });

  // POST /transactions/:txId/unfreeze
  router.post('/:txId/unfreeze', async (req, res, next) => {
    try {
      const { txId } = req.params;
      if (prismaClient) {
        await prismaClient.transactionIntent.update({
          where: { id: txId },
          data: { status: 'QUEUED' },
        });
      }
      res.json({ success: true });
    } catch (err) {
      next(err);
    }
  });

  // GET /transactions/validate_address/:assetId/:address
  router.get('/validate_address/:assetId/:address', (req, res) => {
    const { address } = req.params;
    // Standard EVM check: 42 chars starting with 0x
    const isValid = /^0x[a-fA-F0-9]{40}$/.test(address);
    res.json({
      isValid,
      isActive: true,
      requiresTag: false,
    });
  });

  // POST /transactions/estimate_fee
  router.post('/estimate_fee', (req, res) => {
    const { assetId } = req.body;
    res.json({
      low: { networkFee: '0.00021', gasPrice: '15' },
      medium: { networkFee: '0.00035', gasPrice: '25' },
      high: { networkFee: '0.00050', gasPrice: '35' },
    });
  });

  return router;
}

