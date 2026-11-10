/**
 * @file routes/fireblocks/vaults.js
 * @description Implements Fireblocks Vault Accounts & Wallets endpoints (P0 Wave).
 */

import { Router } from 'express';
import { transformVaultAccount } from '../../dtos/fireblocksTransformers.js';

export function createVaultsRouter(prismaClient, signerProvider) {
  const router = Router();

  // POST /vault/accounts - Create a new vault account
  router.post('/accounts', async (req, res, next) => {
    try {
      const { name, hiddenOnUI = false, customerRefId = null, autoFuel = false } = req.body;
      const tenantId = req.tenantId || 'ten_default';
      const workspaceId = req.workspaceId || 'ws_default';

      if (!name) {
        return res.status(400).json({ message: 'Missing required field: name', code: 1007, subCode: 1 });
      }

      let vault;
      if (prismaClient) {
        vault = await prismaClient.vaultAccount.create({
          data: {
            tenantId,
            workspaceId,
            name,
            hidden: Boolean(hiddenOnUI),
            customerRefId,
            autoFuel: Boolean(autoFuel),
          },
          include: { wallets: { include: { balances: true } } },
        });
      } else {
        vault = {
          id: `vault_${Date.now()}`,
          name,
          hidden: hiddenOnUI,
          customerRefId,
          autoFuel,
          wallets: [],
        };
      }

      res.status(201).json(transformVaultAccount(vault));
    } catch (err) {
      next(err);
    }
  });

  // GET /vault/accounts_paged - List vault accounts paginated
  router.get('/accounts_paged', async (req, res, next) => {
    try {
      const tenantId = req.tenantId || 'ten_default';
      const limit = Math.min(parseInt(req.query.limit || '100', 10), 500);

      let accounts = [];
      if (prismaClient) {
        accounts = await prismaClient.vaultAccount.findMany({
          where: { tenantId },
          take: limit,
          include: { wallets: { include: { balances: true } } },
          orderBy: { createdAt: 'desc' },
        });
      }

      res.json({
        accounts: accounts.map(transformVaultAccount),
        paging: {
          before: null,
          after: null,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  // GET /vault/accounts/:vaultAccountId - Get a single vault account
  router.get('/accounts/:vaultAccountId', async (req, res, next) => {
    try {
      const { vaultAccountId } = req.params;
      const tenantId = req.tenantId || 'ten_default';

      let vault = null;
      if (prismaClient) {
        vault = await prismaClient.vaultAccount.findFirst({
          where: { id: vaultAccountId, tenantId },
          include: { wallets: { include: { balances: true } } },
        });
      }

      if (!vault) {
        return res.status(404).json({ message: `Vault account ${vaultAccountId} not found`, code: 1008, subCode: 0 });
      }

      res.json(transformVaultAccount(vault));
    } catch (err) {
      next(err);
    }
  });

  // PUT /vault/accounts/:vaultAccountId - Rename a vault account
  router.put('/accounts/:vaultAccountId', async (req, res, next) => {
    try {
      const { vaultAccountId } = req.params;
      const { name } = req.body;
      const tenantId = req.tenantId || 'ten_default';

      if (!name) {
        return res.status(400).json({ message: 'Missing required field: name', code: 1007, subCode: 1 });
      }

      let updated = null;
      if (prismaClient) {
        updated = await prismaClient.vaultAccount.update({
          where: { id: vaultAccountId },
          data: { name },
          include: { wallets: { include: { balances: true } } },
        });
      } else {
        updated = { id: vaultAccountId, name, hidden: false, autoFuel: false, wallets: [] };
      }

      res.json(transformVaultAccount(updated));
    } catch (err) {
      next(err);
    }
  });

  // POST /vault/accounts/:vaultAccountId/hide
  router.post('/accounts/:vaultAccountId/hide', async (req, res, next) => {
    try {
      const { vaultAccountId } = req.params;
      if (prismaClient) {
        await prismaClient.vaultAccount.update({
          where: { id: vaultAccountId },
          data: { hidden: true },
        });
      }
      res.json({ success: true });
    } catch (err) {
      next(err);
    }
  });

  // POST /vault/accounts/:vaultAccountId/unhide
  router.post('/accounts/:vaultAccountId/unhide', async (req, res, next) => {
    try {
      const { vaultAccountId } = req.params;
      if (prismaClient) {
        await prismaClient.vaultAccount.update({
          where: { id: vaultAccountId },
          data: { hidden: false },
        });
      }
      res.json({ success: true });
    } catch (err) {
      next(err);
    }
  });

  // POST /vault/accounts/:vaultAccountId/:assetId - Create or activate an asset wallet in a vault
  router.post('/accounts/:vaultAccountId/:assetId', async (req, res, next) => {
    try {
      const { vaultAccountId, assetId } = req.params;
      const tenantId = req.tenantId || 'ten_default';

      // 1. Trigger DKG ceremony via SignerProvider (MPCIUM)
      const curve = assetId.toUpperCase().includes('SOL') ? 'ed25519' : 'secp256k1';
      const mpcKey = await signerProvider.createKey('cluster-default', curve, 2, 3);

      let wallet;
      if (prismaClient) {
        // Persist KeyReference
        const keyRef = await prismaClient.keyReference.create({
          data: {
            publicKey: mpcKey.publicKeyHex,
            curve: curve === 'ed25519' ? 'ED25519' : 'SECP256K1',
            threshold: 2,
            totalShares: 3,
            clusterId: 'cluster-default',
            chainCodeHex: mpcKey.chainCodeHex,
          },
        });

        // Compute Address (Mock / Real adapter)
        const publicAddress = `0x${mpcKey.publicKeyHex.slice(2, 42)}`;

        // Create Wallet
        wallet = await prismaClient.wallet.create({
          data: {
            vaultAccountId,
            assetId: assetId.toUpperCase(),
            chainKey: 'ETH_SEPOLIA',
            keyReferenceId: keyRef.id,
            addresses: {
              create: {
                address: publicAddress,
              },
            },
            balances: {
              create: {
                total: '0',
                available: '0',
                pending: '0',
                locked: '0',
              },
            },
          },
          include: { addresses: true, balances: true },
        });
      } else {
        wallet = {
          id: `wlt_${Date.now()}`,
          assetId,
          addresses: [{ address: `0x${mpcKey.publicKeyHex.slice(2, 42)}` }],
          balances: { total: '0', available: '0', pending: '0', locked: '0' },
        };
      }

      res.status(201).json({
        id: assetId,
        balance: '0',
        available: '0',
        pending: '0',
        frozen: '0',
        address: wallet.addresses[0]?.address,
      });
    } catch (err) {
      next(err);
    }
  });

  // GET /vault/accounts/:vaultAccountId/:assetId/addresses
  router.get('/accounts/:vaultAccountId/:assetId/addresses', async (req, res, next) => {
    try {
      const { vaultAccountId, assetId } = req.params;
      let addresses = [];

      if (prismaClient) {
        const wallet = await prismaClient.wallet.findFirst({
          where: { vaultAccountId, assetId: assetId.toUpperCase() },
          include: { addresses: true },
        });
        if (wallet) {
          addresses = wallet.addresses;
        }
      }

      res.json(
        addresses.map((addr) => ({
          assetId,
          address: addr.address,
          description: null,
          tag: null,
          type: 'Permanent',
        }))
      );
    } catch (err) {
      next(err);
    }
  });

  return router;
}

