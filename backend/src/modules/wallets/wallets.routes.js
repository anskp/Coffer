/**
 * @file modules/wallets/wallets.routes.js
 * @description Fireblocks v2 compatible External, Internal, and Contract Wallet endpoints.
 * Implements COFFER Part 2 Section 11 specifications for counterparty whitelisting and address validation.
 */

import express from 'express';
import { prisma } from '../../db.js';
import { multiChainWalletService } from '../../services/wallets/multiChainWalletService.js';
import { utxoService } from '../../services/bitcoin/utxoService.js';

export const walletsRouter = express.Router();

/**
 * Validates address format for specific assets.
 */
function validateAddressFormat(assetId, address) {
  if (!address || typeof address !== 'string') {
    throw new Error('Address string is required');
  }

  const asset = assetId.toUpperCase();
  if (['ETH', 'USDT', 'USDC', 'MATIC', 'BNB', 'POLYGON'].includes(asset) || asset.startsWith('ERC20')) {
    if (!/^0x[a-fA-F0-9]{40}$/.test(address)) {
      throw new Error(`Invalid EVM address format for asset ${assetId}: must be 42 characters hex starting with 0x`);
    }
  } else if (asset === 'BTC') {
    if (!/^(1|3|bc1|tb1|m|n|2)[a-zA-HJ-NP-Z0-9]{25,62}$/.test(address)) {
      throw new Error(`Invalid Bitcoin address format: ${address}`);
    }
  } else if (asset === 'SOL') {
    if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(address)) {
      throw new Error(`Invalid Solana Base58 address format: ${address}`);
    }
  }
  return true;
}

/**
 * GET /v1/external_wallets
 */
walletsRouter.get(['/external_wallets', '/v1/external_wallets'], async (req, res, next) => {
  try {
    const externalWallets = await prisma.externalWallet.findMany({
      where: { tenantId: req.tenantId },
      include: { assets: true },
      orderBy: { createdAt: 'desc' },
    });

    res.json(externalWallets.map((w) => ({
      id: w.id,
      name: w.name,
      customerRefId: w.customerRefId,
      assets: w.assets.map((a) => ({
        id: a.assetId,
        address: a.address,
        tag: a.tag,
        status: a.status,
      })),
    })));
  } catch (err) {
    next(err);
  }
});

/**
 * POST /v1/external_wallets
 * Creates a new external counterparty wallet reference
 */
walletsRouter.post(['/external_wallets', '/v1/external_wallets'], async (req, res, next) => {
  try {
    const { name, customerRefId } = req.body;
    if (!name) {
      return res.status(400).json({ message: 'Missing required field: name', code: 40001 });
    }

    const wallet = await prisma.externalWallet.create({
      data: {
        tenantId: req.tenantId,
        workspaceId: req.workspaceId || null,
        name,
        customerRefId: customerRefId || null,
      },
      include: { assets: true },
    });

    res.status(201).json({
      id: wallet.id,
      name: wallet.name,
      customerRefId: wallet.customerRefId,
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
    const wallet = await prisma.externalWallet.findUnique({
      where: { id: req.params.walletId },
      include: { assets: true },
    });

    if (!wallet) {
      return res.status(404).json({ message: 'External wallet not found', code: 40405 });
    }

    res.json({
      id: wallet.id,
      name: wallet.name,
      customerRefId: wallet.customerRefId,
      assets: wallet.assets.map((a) => ({
        id: a.assetId,
        address: a.address,
        tag: a.tag,
        status: a.status,
      })),
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /v1/external_wallets/:walletId/:assetId
 * POST /v1/external_wallets/:walletId/assets
 * Adds an asset and address to an external counterparty wallet with address validation
 */
walletsRouter.post([
  '/external_wallets/:walletId/assets',
  '/v1/external_wallets/:walletId/assets',
  '/external_wallets/:walletId/:assetId',
  '/v1/external_wallets/:walletId/:assetId',
], async (req, res, next) => {
  try {
    const walletId = req.params.walletId;
    const assetId = (req.params.assetId || req.body.assetId || 'ETH').toUpperCase();
    const { address, tag } = req.body;

    if (!address) {
      return res.status(400).json({ message: 'Missing required field: address', code: 40001 });
    }

    // Validate chain-specific address format
    try {
      validateAddressFormat(assetId, address);
    } catch (valErr) {
      return res.status(400).json({ message: valErr.message, code: 40002 });
    }

    const wallet = await prisma.externalWallet.findUnique({ where: { id: walletId } });
    if (!wallet) {
      return res.status(404).json({ message: 'External wallet not found', code: 40405 });
    }

    const asset = await prisma.externalWalletAsset.upsert({
      where: {
        externalWalletId_assetId_address: {
          externalWalletId: walletId,
          assetId,
          address,
        },
      },
      create: {
        externalWalletId: walletId,
        assetId,
        address,
        tag: tag || null,
        status: 'APPROVED',
      },
      update: {
        tag: tag || null,
        status: 'APPROVED',
      },
    });

    res.status(201).json({
      id: asset.assetId,
      address: asset.address,
      tag: asset.tag,
      status: asset.status,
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
    await prisma.externalWallet.deleteMany({ where: { id: req.params.walletId } });
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

/**
 * DELETE /v1/external_wallets/:walletId/:assetId
 */
walletsRouter.delete([
  '/external_wallets/:walletId/:assetId',
  '/v1/external_wallets/:walletId/:assetId',
], async (req, res, next) => {
  try {
    const { walletId, assetId } = req.params;
    await prisma.externalWalletAsset.deleteMany({
      where: {
        externalWalletId: walletId,
        assetId: assetId.toUpperCase(),
      },
    });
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

/**
 * GET /v1/wallets/:id/multichain
 * Returns unified multi-chain wallet topology, key associations, and multi-network addresses.
 */
walletsRouter.get(['/wallets/:id/multichain', '/v1/wallets/:id/multichain'], async (req, res, next) => {
  try {
    const { id } = req.params;
    const wallet = await prisma.wallet.findUnique({
      where: { id },
      include: {
        keyReference: true,
        keyAssociations: { include: { keyReference: true } },
        addresses: { include: { network: true } },
        balances: true,
      },
    });

    if (!wallet) {
      return res.status(404).json({ message: `Wallet ${id} not found`, code: 40401 });
    }

    res.json({
      walletId: wallet.id,
      vaultAccountId: wallet.vaultAccountId,
      assetId: wallet.assetId,
      chainKey: wallet.chainKey,
      primaryKey: wallet.keyReference ? {
        id: wallet.keyReference.id,
        curve: wallet.keyReference.curve,
        status: wallet.keyReference.status,
      } : null,
      keyAssociations: (wallet.keyAssociations || []).map((ka) => ({
        id: ka.id,
        keyReferenceId: ka.keyReferenceId,
        curve: ka.curve,
        algorithm: ka.algorithm,
        purpose: ka.purpose,
        status: ka.status,
        keyReference: ka.keyReference ? {
          id: ka.keyReference.id,
          curve: ka.keyReference.curve,
          status: ka.keyReference.status,
        } : null,
      })),
      addresses: (wallet.addresses || []).map((a) => ({
        id: a.id,
        address: a.address,
        networkCode: a.network?.networkCode || a.networkId,
        chainFamily: a.network?.family || 'EVM',
        status: a.status,
      })),
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /v1/wallets/:id/key-associations
 * Associates an MPC key reference with a wallet for a specific curve (SECP256K1 or ED25519).
 */
walletsRouter.post(['/wallets/:id/key-associations', '/v1/wallets/:id/key-associations'], async (req, res, next) => {
  try {
    const { id } = req.params;
    const { keyReferenceId, curve = 'SECP256K1', algorithm = 'ECDSA_SECP256K1', purpose = 'TRANSFER' } = req.body;

    if (!keyReferenceId) {
      return res.status(400).json({ message: 'Missing keyReferenceId', code: 40001 });
    }

    const association = await multiChainWalletService.associateKeyWithWallet({
      walletId: id,
      keyReferenceId,
      curve,
      algorithm,
      purpose,
    });

    res.status(201).json(association);
  } catch (err) {
    next(err);
  }
});

/**
 * POST /v1/wallets/:id/derive-address
 * Derives and binds a chain-specific network address to a wallet.
 */
walletsRouter.post(['/wallets/:id/derive-address', '/v1/wallets/:id/derive-address'], async (req, res, next) => {
  try {
    const { id } = req.params;
    const { networkCode, keyAssociationId } = req.body;

    if (!networkCode) {
      return res.status(400).json({ message: 'Missing networkCode', code: 40001 });
    }

    const result = await multiChainWalletService.deriveAndBindAddress({
      walletId: id,
      networkCode,
      keyAssociationId,
    });

    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /v1/wallets/:id/utxos
 * Lists unspent, reserved, and spent Bitcoin UTXOs for a wallet.
 */
walletsRouter.get(['/wallets/:id/utxos', '/v1/wallets/:id/utxos'], async (req, res, next) => {
  try {
    const { id } = req.params;
    const { networkId = 'bitcoin-testnet', status } = req.query;

    const where = {
      networkId,
      walletAddress: {
        walletId: id,
      },
    };
    if (status) {
      where.status = status.toUpperCase();
    }

    const utxos = await prisma.bitcoinUtxo.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    res.json(utxos.map((u) => ({
      id: u.id,
      txid: u.txid,
      vout: u.vout,
      amountSatoshis: u.amountSatoshis.toString(),
      address: u.address,
      status: u.status,
      confirmations: u.confirmations,
      blockHeight: u.blockHeight ? u.blockHeight.toString() : null,
      reservedForTxId: u.reservedForTxId,
      reservedAt: u.reservedAt,
    })));
  } catch (err) {
    next(err);
  }
});

/**
 * POST /v1/wallets/:id/utxos
 * Registers or updates a Bitcoin UTXO for a wallet address.
 */
walletsRouter.post(['/wallets/:id/utxos', '/v1/wallets/:id/utxos'], async (req, res, next) => {
  try {
    const { id } = req.params;
    const {
      networkId = 'bitcoin-testnet',
      walletAddressId,
      txid,
      vout,
      amountSatoshis,
      scriptPubKey,
      address,
      blockHeight,
      confirmations = 0,
    } = req.body;

    if (!txid || vout === undefined || !amountSatoshis || !address) {
      return res.status(400).json({ message: 'Missing mandatory UTXO fields: txid, vout, amountSatoshis, address', code: 40001 });
    }

    const utxo = await utxoService.registerUtxo({
      networkId,
      walletAddressId,
      txid,
      vout: Number(vout),
      amountSatoshis,
      scriptPubKey: scriptPubKey || '0014' + txid.substring(0, 40),
      address,
      blockHeight,
      confirmations,
    });

    res.status(201).json({
      id: utxo.id,
      txid: utxo.txid,
      vout: utxo.vout,
      amountSatoshis: utxo.amountSatoshis.toString(),
      address: utxo.address,
      status: utxo.status,
    });
  } catch (err) {
    next(err);
  }
});
