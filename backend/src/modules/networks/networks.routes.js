/**
 * @file routes/networks.routes.js
 * @description EVM Multi-Network Management, Health & Discovery Endpoints.
 * COFFER Part 3 Section 3, 15.1 & Revision 1.1
 */

import express from 'express';
import { networkRegistry } from '../../services/network/networkRegistry.js';
import { rpcClient } from '../../services/network/rpcClient.js';
import { prisma } from '../../db.js';

export const networksRouter = express.Router();

/**
 * GET /v1/networks
 * List all configured networks
 */
networksRouter.get(['/networks', '/v1/networks'], async (req, res, next) => {
  try {
    const { environment, status } = req.query;
    let networks = await networkRegistry.listNetworks();

    if (environment) {
      networks = networks.filter((n) => n.environment === String(environment).toUpperCase());
    }
    if (status) {
      networks = networks.filter((n) => n.status === String(status).toUpperCase());
    }

    res.json({
      networks: networks.map((net) => ({
        id: net.id,
        networkCode: net.networkCode,
        name: net.name,
        environment: net.environment,
        chainId: net.chainId.toString(),
        nativeAssetSymbol: net.nativeAssetSymbol,
        status: net.status,
        explorerUrl: net.explorerUrl,
        confirmationBlocks: net.confirmationBlocks,
        finalityBlocks: net.finalityBlocks,
        isTestnet: net.environment === 'TESTNET',
      })),
      total: networks.length,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /v1/networks/:networkId
 * Get network details by ID or networkCode
 */
networksRouter.get(['/networks/:networkId', '/v1/networks/:networkId'], async (req, res, next) => {
  try {
    const { networkId } = req.params;
    const network = await networkRegistry.getNetwork(networkId);

    const providers = await networkRegistry.getRpcProviders(network.id);

    res.json({
      id: network.id,
      networkCode: network.networkCode,
      name: network.name,
      environment: network.environment,
      chainId: network.chainId.toString(),
      nativeAssetSymbol: network.nativeAssetSymbol,
      status: network.status,
      explorerUrl: network.explorerUrl,
      confirmationBlocks: network.confirmationBlocks,
      finalityBlocks: network.finalityBlocks,
      providers: providers.map((p) => ({
        id: p.id,
        priority: p.priority,
        healthStatus: p.healthStatus,
        latencyMs: p.latencyMs,
        reportedChainId: p.reportedChainId ? p.reportedChainId.toString() : null,
      })),
    });
  } catch (err) {
    if (err.message.includes('not found') || err.message.includes('No network found')) {
      return res.status(404).json({ error: 'NetworkNotFoundError', message: err.message });
    }
    next(err);
  }
});

/**
 * GET /v1/networks/:networkId/health
 * Live RPC health check and chain ID verification
 */
networksRouter.get(['/networks/:networkId/health', '/v1/networks/:networkId/health'], async (req, res, next) => {
  try {
    const { networkId } = req.params;
    const network = await networkRegistry.getNetwork(networkId);

    const health = await rpcClient.checkHealth(network.id);
    const blockNumber = await rpcClient.getBlockNumber(network.id).catch(() => null);

    res.json({
      networkCode: network.networkCode,
      chainId: network.chainId.toString(),
      isHealthy: health.healthy,
      providers: health.providers,
      currentBlockNumber: blockNumber ? blockNumber.toString() : null,
      checkedAt: new Date().toISOString(),
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /v1/networks/:networkId/assets
 * Supported native assets for network
 */
networksRouter.get(['/networks/:networkId/assets', '/v1/networks/:networkId/assets'], async (req, res, next) => {
  try {
    const { networkId } = req.params;
    const network = await networkRegistry.getNetwork(networkId);

    const nativeAsset = await prisma.nativeAsset.findFirst({
      where: { networkId: network.id },
    });

    res.json({
      assets: nativeAsset
        ? [
            {
              id: nativeAsset.id,
              assetId: nativeAsset.assetId,
              symbol: nativeAsset.symbol,
              decimals: nativeAsset.decimals,
              assetType: nativeAsset.assetType,
              status: nativeAsset.status,
              isNative: true,
            },
          ]
        : [],
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /v1/assets/:assetId
 * Global asset details
 */
networksRouter.get(['/assets/:assetId', '/v1/assets/:assetId'], async (req, res, next) => {
  try {
    const { assetId } = req.params;
    const asset = await prisma.nativeAsset.findFirst({
      where: { assetId: assetId.toUpperCase() },
      include: { network: true },
    });

    if (!asset) {
      return res.status(404).json({ error: 'AssetNotFoundError', message: `Asset ${assetId} not found` });
    }

    res.json({
      id: asset.id,
      assetId: asset.assetId,
      symbol: asset.symbol,
      decimals: asset.decimals,
      assetType: asset.assetType,
      status: asset.status,
      network: {
        id: asset.network.id,
        networkCode: asset.network.networkCode,
        chainId: asset.network.chainId.toString(),
      },
    });
  } catch (err) {
    next(err);
  }
});

