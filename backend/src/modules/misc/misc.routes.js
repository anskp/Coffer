/**
 * @file routes/fireblocks/misc.js
 * @description Fireblocks v2 compatible Supported Assets, Workspaces, and Audit Logs endpoints.
 */

import express from 'express';
import { prisma } from '../../db.js';

export const miscRouter = express.Router();

const SUPPORTED_ASSETS = [
  { id: 'ETH', name: 'Ethereum', type: 'BASE_ASSET', contractAddress: '', nativeAsset: 'ETH', decimals: 18 },
  { id: 'ETH_TEST5', name: 'Sepolia Testnet Ether', type: 'BASE_ASSET', contractAddress: '', nativeAsset: 'ETH_TEST5', decimals: 18 },
  { id: 'BTC', name: 'Bitcoin', type: 'BASE_ASSET', contractAddress: '', nativeAsset: 'BTC', decimals: 8 },
  { id: 'BTC_TEST', name: 'Bitcoin Testnet', type: 'BASE_ASSET', contractAddress: '', nativeAsset: 'BTC_TEST', decimals: 8 },
  { id: 'SOL', name: 'Solana', type: 'BASE_ASSET', contractAddress: '', nativeAsset: 'SOL', decimals: 9 },
  { id: 'SOL_TEST', name: 'Solana Devnet', type: 'BASE_ASSET', contractAddress: '', nativeAsset: 'SOL_TEST', decimals: 9 },
  { id: 'USDT', name: 'Tether USD', type: 'ERC20', contractAddress: '0xdAC17F958D2ee523a2206206994597C13D831ec7', nativeAsset: 'ETH', decimals: 6 },
  { id: 'USDT_SEPOLIA', name: 'Mock Tether USD (Sepolia)', type: 'ERC20', contractAddress: '0x477cae65d5565f444bd6f71bc02e5658ba89c3e7', nativeAsset: 'ETH_TEST5', decimals: 18 },
  { id: 'USDC', name: 'USD Coin', type: 'ERC20', contractAddress: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48', nativeAsset: 'ETH', decimals: 6 },
  { id: 'USDC_SEPOLIA', name: 'Mock USD Coin (Sepolia)', type: 'ERC20', contractAddress: '0xf3f6f980917e9304D8dC9828A463BDf4b59239D4', nativeAsset: 'ETH_TEST5', decimals: 18 },
  { id: 'MATIC_POLYGON', name: 'Polygon MATIC', type: 'BASE_ASSET', contractAddress: '', nativeAsset: 'MATIC_POLYGON', decimals: 18 },
  { id: 'BASE', name: 'Base Ether', type: 'BASE_ASSET', contractAddress: '', nativeAsset: 'BASE', decimals: 18 },
];

/**
 * GET /v1/supported_assets & /supported_assets
 */
miscRouter.get(['/supported_assets', '/v1/supported_assets'], (req, res) => {
  res.json(SUPPORTED_ASSETS);
});

/**
 * GET /v1/workspaces
 */
miscRouter.get(['/workspaces', '/v1/workspaces'], async (req, res, next) => {
  try {
    const workspaces = await prisma.workspace.findMany({
      where: { tenantId: req.tenantId },
    });
    res.json(workspaces);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /v1/audit_logs
 */
miscRouter.get(['/audit_logs', '/v1/audit_logs'], async (req, res, next) => {
  try {
    const logs = await prisma.auditEvent.findMany({
      where: { tenantId: req.tenantId },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    res.json(logs);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /v1/exchange_accounts
 */
miscRouter.get(['/exchange_accounts', '/v1/exchange_accounts'], (req, res) => {
  res.json([]);
});

/**
 * GET /v1/fiat_accounts
 */
miscRouter.get(['/fiat_accounts', '/v1/fiat_accounts'], (req, res) => {
  res.json([]);
});

