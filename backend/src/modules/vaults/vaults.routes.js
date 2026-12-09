/**
 * @file routes/fireblocks/vaults.js
 * @description Fireblocks v2 compatible Vault and Asset Wallet endpoints.
 */

import express from 'express';
import { prisma } from '../../db.js';
import {
  transformVaultAccount,
  transformAssetWallet,
} from '../../dtos/fireblocksTransformers.js';
import { mpciumClient } from '../../mpcium/mpciumClient.js';
import { evmAdapter } from '../../chain-adapters/evmAdapter.js';
import { bitcoinAdapter } from '../../chain-adapters/bitcoinAdapter.js';
import { solanaAdapter } from '../../chain-adapters/solanaAdapter.js';
import { tronAdapter } from '../../chain-adapters/tronAdapter.js';
import { requireScope } from '../../middleware/developerAuth.js';
import { indexerAddressSync } from '../../services/indexer/indexerAddressSync.js';

export const vaultsRouter = express.Router();

/**
 * GET /v1/vault/accounts
 * List all vault accounts
 */
vaultsRouter.get(['/vault/accounts', '/v1/vault/accounts'], requireScope('wallets:read'), async (req, res, next) => {
  try {
    const tenantId = req.tenantId;
    const { namePrefix, limit = 50 } = req.query;

    const where = { tenantId };
    if (namePrefix) {
      where.name = { startsWith: String(namePrefix) };
    }

    const vaults = await prisma.vaultAccount.findMany({
      where,
      include: {
        wallets: {
          include: { addresses: true, balances: true },
        },
      },
      take: Number(limit),
      orderBy: { createdAt: 'asc' },
    });

    res.json(vaults.map(transformVaultAccount));
  } catch (err) {
    next(err);
  }
});

/**
 * POST /v1/vault/accounts
 * Create a new vault account
 */
vaultsRouter.post(['/vault/accounts', '/v1/vault/accounts'], requireScope('wallets:write'), async (req, res, next) => {
  try {
    const tenantId = req.tenantId;
    let workspaceId = req.workspaceId;

    if (!workspaceId) {
      const workspace = await prisma.workspace.findFirst({ where: { tenantId } });
      workspaceId = workspace?.id;
    }

    const { name, hiddenOnUI = false, customerRefId, autoFuel = false } = req.body;

    if (!name) {
      return res.status(400).json({ message: 'Missing required field: name', code: 40001 });
    }

    const vault = await prisma.vaultAccount.create({
      data: {
        tenantId,
        workspaceId,
        name,
        hidden: Boolean(hiddenOnUI),
        customerRefId: customerRefId || null,
        autoFuel: Boolean(autoFuel),
      },
      include: {
        wallets: {
          include: { addresses: true, balances: true },
        },
      },
    });

    res.status(201).json(transformVaultAccount(vault));
  } catch (err) {
    next(err);
  }
});

/**
 * GET /v1/vault/accounts/:vaultId
 */
vaultsRouter.get(['/vault/accounts/:vaultId', '/v1/vault/accounts/:vaultId'], async (req, res, next) => {
  try {
    const { vaultId } = req.params;
    const vault = await prisma.vaultAccount.findUnique({
      where: { id: vaultId },
      include: {
        wallets: {
          include: { addresses: true, balances: true },
        },
      },
    });

    if (!vault) {
      return res.status(404).json({ message: `Vault account ${vaultId} not found`, code: 40401 });
    }

    res.json(transformVaultAccount(vault));
  } catch (err) {
    next(err);
  }
});

/**
 * PUT /v1/vault/accounts/:vaultId
 */
vaultsRouter.put(['/vault/accounts/:vaultId', '/v1/vault/accounts/:vaultId'], async (req, res, next) => {
  try {
    const { vaultId } = req.params;
    const { name } = req.body;

    const vault = await prisma.vaultAccount.update({
      where: { id: vaultId },
      data: { name },
      include: {
        wallets: {
          include: { addresses: true, balances: true },
        },
      },
    });

    res.json(transformVaultAccount(vault));
  } catch (err) {
    next(err);
  }
});

/**
 * POST /v1/vault/accounts/:vaultId/hide
 */
vaultsRouter.post(['/vault/accounts/:vaultId/hide', '/v1/vault/accounts/:vaultId/hide'], async (req, res, next) => {
  try {
    await prisma.vaultAccount.update({
      where: { id: req.params.vaultId },
      data: { hidden: true },
    });
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /v1/vault/accounts/:vaultId/unhide
 */
vaultsRouter.post(['/vault/accounts/:vaultId/unhide', '/v1/vault/accounts/:vaultId/unhide'], async (req, res, next) => {
  try {
    await prisma.vaultAccount.update({
      where: { id: req.params.vaultId },
      data: { hidden: false },
    });
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /v1/vault/accounts/:vaultId/set_auto_fuel
 */
vaultsRouter.post(['/vault/accounts/:vaultId/set_auto_fuel', '/v1/vault/accounts/:vaultId/set_auto_fuel'], async (req, res, next) => {
  try {
    const { autoFuel } = req.body;
    await prisma.vaultAccount.update({
      where: { id: req.params.vaultId },
      data: { autoFuel: Boolean(autoFuel) },
    });
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /v1/vault/accounts/:vaultId/max_spendable_amount
 */
vaultsRouter.get(['/vault/accounts/:vaultId/max_spendable_amount', '/v1/vault/accounts/:vaultId/max_spendable_amount'], async (req, res, next) => {
  try {
    const { vaultId } = req.params;
    const { assetId } = req.query;

    const wallet = await prisma.wallet.findFirst({
      where: { vaultAccountId: vaultId, assetId: String(assetId) },
      include: { balances: true },
    });

    const maxSpendable = wallet?.balances?.available || '0';
    res.json({ maxSpendableAmount: maxSpendable });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /v1/vault/accounts/:vaultId/:assetId
 */
vaultsRouter.get(['/vault/accounts/:vaultId/:assetId', '/v1/vault/accounts/:vaultId/:assetId'], async (req, res, next) => {
  try {
    const { vaultId, assetId } = req.params;
    const wallet = await prisma.wallet.findFirst({
      where: { vaultAccountId: vaultId, assetId },
      include: { addresses: true, balances: true },
    });

    if (!wallet) {
      return res.status(404).json({ message: `Asset ${assetId} not found in vault ${vaultId}`, code: 40402 });
    }

    res.json(transformAssetWallet(wallet));
  } catch (err) {
    next(err);
  }
});

/**
 * Core helper to explicitly create an EOA MPC asset wallet under a vault account.
 */
async function createAssetWallet({ vaultId, assetId, tenantId }) {
  const vault = await prisma.vaultAccount.findUnique({ where: { id: vaultId } });
  if (!vault) {
    const err = new Error(`Vault account ${vaultId} not found`);
    err.status = 404;
    err.code = 40401;
    throw err;
  }

  // Check if wallet already exists
  const existingWallet = await prisma.wallet.findFirst({
    where: { vaultAccountId: vaultId, assetId },
    include: { addresses: true, balances: true },
  });
  if (existingWallet) {
    return transformAssetWallet(existingWallet);
  }

  // Determine curve & chain (matches console.routes.js)
  const curve = assetId === 'SOL' ? 'ED25519' : 'SECP256K1';
  let chainKey = 'ethereum-sepolia';
  if (assetId === 'BTC') chainKey = 'bitcoin-testnet';
  else if (assetId === 'SOL') chainKey = 'solana-devnet';
  else if (assetId === 'MATIC' || assetId === 'POL') chainKey = 'polygon-amoy';
  else if (assetId === 'BNB') chainKey = 'bnb-testnet';
  else if (assetId === 'TRX') chainKey = 'tron-nile';
  else if (assetId === 'ARB') chainKey = 'arbitrum-sepolia';
  else if (assetId === 'AVAX') chainKey = 'avalanche-fuji';

  // Generate MPC key directly via mpciumClient (same path as dashboard)
  const keygenRes = await mpciumClient.keygen(curve);
  const keyRef = await prisma.keyReference.create({
    data: {
      mpcKeyId: keygenRes.keyId || null,
      publicKey: keygenRes.publicKey,
      curve,
      threshold: 2,
      totalShares: 3,
      clusterId: keygenRes.keyId || 'cluster-prod-01',
      status: 'ACTIVE',
    },
  });

  // Derive Address
  let derivedAddress = '';
  if (curve === 'ED25519') {
    derivedAddress = solanaAdapter.deriveAddress(keygenRes.publicKey);
  } else if (assetId === 'BTC') {
    derivedAddress = bitcoinAdapter.deriveAddress(keygenRes.publicKey, 'bitcoin-testnet');
  } else if (assetId === 'TRX') {
    derivedAddress = tronAdapter.deriveAddress(keygenRes.publicKey);
  } else {
    derivedAddress = evmAdapter.deriveAddress(keygenRes.publicKey);
  }

  // Create Wallet with Address and Balance
  const wallet = await prisma.wallet.create({
    data: {
      vaultAccountId: vaultId,
      keyReferenceId: keyRef.id,
      assetId,
      chainKey,
      addresses: {
        create: {
          address: derivedAddress,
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

  // Automatically synchronize newly derived address into Fystack Indexer
  indexerAddressSync.syncAddress({ address: derivedAddress, networkId: chainKey }).catch(() => {});

  return transformAssetWallet(wallet);
}

/**
 * POST /v1/vault/accounts/:vaultId/wallets
 * Explicit EOA MPC wallet creation endpoint (COFFER Part 2 specification)
 * Registered before generic :assetId route to prevent route collision.
 */
vaultsRouter.post(['/vault/accounts/:vaultId/wallets', '/v1/vault/accounts/:vaultId/wallets'], async (req, res, next) => {
  try {
    const { vaultId } = req.params;
    const assetId = (req.body?.assetId || 'ETH').toUpperCase();
    const wallet = await createAssetWallet({
      vaultId,
      assetId,
      tenantId: req.tenantId,
    });
    res.status(201).json(wallet);
  } catch (err) {
    if (err.status) {
      return res.status(err.status).json({ message: err.message, code: err.code });
    }
    next(err);
  }
});

/**
 * POST /v1/vault/accounts/:vaultId/:assetId
 * Create an asset wallet under vault account via Fireblocks route (triggers MPC DKG)
 */
vaultsRouter.post(['/vault/accounts/:vaultId/:assetId', '/v1/vault/accounts/:vaultId/:assetId'], async (req, res, next) => {
  try {
    const { vaultId, assetId } = req.params;
    const wallet = await createAssetWallet({
      vaultId,
      assetId: assetId.toUpperCase(),
      tenantId: req.tenantId,
    });
    res.status(201).json(wallet);
  } catch (err) {
    if (err.status) {
      return res.status(err.status).json({ message: err.message, code: err.code });
    }
    next(err);
  }
});

/**
 * GET /v1/vault/accounts/:vaultId/:assetId/addresses
 */
vaultsRouter.get(['/vault/accounts/:vaultId/:assetId/addresses', '/v1/vault/accounts/:vaultId/:assetId/addresses'], async (req, res, next) => {
  try {
    const { vaultId, assetId } = req.params;
    const wallet = await prisma.wallet.findFirst({
      where: { vaultAccountId: vaultId, assetId },
      include: { addresses: true },
    });

    if (!wallet) {
      return res.status(404).json({ message: 'Wallet not found', code: 40402 });
    }

    res.json(
      wallet.addresses.map((a) => ({
        assetId: wallet.assetId,
        address: a.address,
        tag: undefined,
        description: 'Deposit Address',
        type: 'PERMANENT',
      }))
    );
  } catch (err) {
    next(err);
  }
});

/**
 * POST /v1/vault/accounts/:vaultId/:assetId/addresses
 */
vaultsRouter.post(['/vault/accounts/:vaultId/:assetId/addresses', '/v1/vault/accounts/:vaultId/:assetId/addresses'], async (req, res, next) => {
  try {
    const { vaultId, assetId } = req.params;
    const wallet = await prisma.wallet.findFirst({
      where: { vaultAccountId: vaultId, assetId },
      include: { addresses: true },
    });

    if (!wallet) {
      return res.status(404).json({ message: 'Wallet not found', code: 40402 });
    }

    const addr = wallet.addresses[0]?.address || '0x' + '00'.repeat(20);
    res.status(201).json({
      assetId: wallet.assetId,
      address: addr,
      description: req.body?.description || 'Generated Address',
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /v1/vault/assets
 */
vaultsRouter.get(['/vault/assets', '/v1/vault/assets'], async (req, res, next) => {
  try {
    const tenantId = req.tenantId;
    const wallets = await prisma.wallet.findMany({
      where: { vaultAccount: { tenantId } },
      include: { balances: true },
    });

    const assetMap = {};
    for (const w of wallets) {
      if (!assetMap[w.assetId]) {
        assetMap[w.assetId] = {
          id: w.assetId,
          total: '0',
          available: '0',
          pending: '0',
          frozen: '0',
        };
      }
      assetMap[w.assetId].total = (parseFloat(assetMap[w.assetId].total) + parseFloat(w.balances?.total || 0)).toString();
      assetMap[w.assetId].available = (parseFloat(assetMap[w.assetId].available) + parseFloat(w.balances?.available || 0)).toString();
    }

    res.json(Object.values(assetMap));
  } catch (err) {
    next(err);
  }
});
