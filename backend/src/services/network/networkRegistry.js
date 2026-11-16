/**
 * @file services/network/networkRegistry.js
 * @description Central Network Registry & Multi-EVM Environment Catalog.
 * Implements COFFER Part 3 Revision 1.1 Multi-Network Rollout Matrix:
 * - Ethereum Mainnet (Chain ID 1)
 * - Ethereum Sepolia Testnet (Chain ID 11155111)
 * - BNB Smart Chain Mainnet (Chain ID 56)
 * - BNB Smart Chain Testnet (Chain ID 97)
 */

import { prisma } from '../../db.js';
import {
  NetworkNotFoundError,
  NetworkDisabledError,
} from './errors.js';

export const INITIAL_NETWORKS = [
  // EVM Networks
  {
    networkCode: 'ethereum-sepolia',
    name: 'Ethereum Sepolia Testnet',
    family: 'EVM',
    environment: 'TESTNET',
    chainId: 11155111n,
    nativeAssetSymbol: 'ETH',
    nativeAssetName: 'Sepolia Ether',
    nativeAssetDecimals: 18,
    status: 'ACTIVE',
    explorerUrl: 'https://sepolia.etherscan.io',
    confirmationBlocks: 2,
    finalityBlocks: 12,
    rpcUrls: [
      process.env.RPC_ETH_SEPOLIA || 'https://rpc.sepolia.org',
      'https://ethereum-sepolia-rpc.publicnode.com',
    ],
  },
  {
    networkCode: 'ethereum-mainnet',
    name: 'Ethereum Mainnet',
    family: 'EVM',
    environment: 'MAINNET',
    chainId: 1n,
    nativeAssetSymbol: 'ETH',
    nativeAssetName: 'Ether',
    nativeAssetDecimals: 18,
    status: 'ACTIVE',
    explorerUrl: 'https://etherscan.io',
    confirmationBlocks: 3,
    finalityBlocks: 64,
    signingEnabled: false, // Guarded read-only in Part 3
    rpcUrls: [
      process.env.RPC_ETH_MAINNET || 'https://eth.llamarpc.com',
      'https://rpc.ankr.com/eth',
    ],
  },
  {
    networkCode: 'bnb-testnet',
    name: 'BNB Smart Chain Testnet',
    family: 'EVM',
    environment: 'TESTNET',
    chainId: 97n,
    nativeAssetSymbol: 'BNB',
    nativeAssetName: 'Testnet BNB',
    nativeAssetDecimals: 18,
    status: 'ACTIVE',
    explorerUrl: 'https://testnet.bscscan.com',
    confirmationBlocks: 3,
    finalityBlocks: 15,
    rpcUrls: [
      'https://data-seed-prebsc-1-s1.binance.org:8545',
      'https://bsc-testnet-rpc.publicnode.com',
    ],
  },
  {
    networkCode: 'bnb-mainnet',
    name: 'BNB Smart Chain Mainnet',
    family: 'EVM',
    environment: 'MAINNET',
    chainId: 56n,
    nativeAssetSymbol: 'BNB',
    nativeAssetName: 'BNB',
    nativeAssetDecimals: 18,
    status: 'ACTIVE',
    explorerUrl: 'https://bscscan.com',
    confirmationBlocks: 5,
    finalityBlocks: 20,
    signingEnabled: false,
    rpcUrls: [
      'https://binance.llamarpc.com',
      'https://bsc-dataseed.binance.org',
    ],
  },

  // Bitcoin Networks
  {
    networkCode: 'bitcoin-testnet',
    name: 'Bitcoin Testnet (testnet3)',
    family: 'BITCOIN',
    environment: 'TESTNET',
    chainId: 1n,
    nativeAssetSymbol: 'BTC',
    nativeAssetName: 'Testnet Bitcoin',
    nativeAssetDecimals: 8,
    status: 'ACTIVE',
    explorerUrl: 'https://mempool.space/testnet',
    confirmationBlocks: 1,
    finalityBlocks: 6,
    rpcUrls: [
      'https://blockstream.info/testnet/api',
    ],
  },
  {
    networkCode: 'bitcoin-mainnet',
    name: 'Bitcoin Mainnet',
    family: 'BITCOIN',
    environment: 'MAINNET',
    chainId: 0n,
    nativeAssetSymbol: 'BTC',
    nativeAssetName: 'Bitcoin',
    nativeAssetDecimals: 8,
    status: 'ACTIVE',
    explorerUrl: 'https://mempool.space',
    confirmationBlocks: 2,
    finalityBlocks: 6,
    signingEnabled: false,
    rpcUrls: [
      'https://blockstream.info/api',
    ],
  },

  // Solana Networks
  {
    networkCode: 'solana-devnet',
    name: 'Solana Devnet',
    family: 'SOLANA',
    environment: 'DEVNET',
    chainId: 102n,
    nativeAssetSymbol: 'SOL',
    nativeAssetName: 'SOL',
    nativeAssetDecimals: 9,
    status: 'ACTIVE',
    explorerUrl: 'https://explorer.solana.com/?cluster=devnet',
    confirmationBlocks: 1,
    finalityBlocks: 32,
    rpcUrls: [
      'https://api.devnet.solana.com',
    ],
  },
  {
    networkCode: 'solana-testnet',
    name: 'Solana Testnet',
    family: 'SOLANA',
    environment: 'TESTNET',
    chainId: 103n,
    nativeAssetSymbol: 'SOL',
    nativeAssetName: 'SOL',
    nativeAssetDecimals: 9,
    status: 'ACTIVE',
    explorerUrl: 'https://explorer.solana.com/?cluster=testnet',
    confirmationBlocks: 1,
    finalityBlocks: 32,
    rpcUrls: [
      'https://api.testnet.solana.com',
    ],
  },
  {
    networkCode: 'solana-mainnet',
    name: 'Solana Mainnet Beta',
    family: 'SOLANA',
    environment: 'MAINNET',
    chainId: 101n,
    nativeAssetSymbol: 'SOL',
    nativeAssetName: 'SOL',
    nativeAssetDecimals: 9,
    status: 'ACTIVE',
    explorerUrl: 'https://explorer.solana.com',
    confirmationBlocks: 1,
    finalityBlocks: 32,
    signingEnabled: false,
    rpcUrls: [
      'https://api.mainnet-beta.solana.com',
    ],
  },

  // TRON Networks
  {
    networkCode: 'tron-nile',
    name: 'TRON Nile Testnet',
    family: 'TRON',
    environment: 'TESTNET',
    chainId: 201910292n,
    nativeAssetSymbol: 'TRX',
    nativeAssetName: 'Testnet TRX',
    nativeAssetDecimals: 6,
    status: 'ACTIVE',
    explorerUrl: 'https://nile.tronscan.org',
    confirmationBlocks: 1,
    finalityBlocks: 19,
    rpcUrls: [
      'https://nile.trongrid.io',
    ],
  },
  {
    networkCode: 'tron-mainnet',
    name: 'TRON Mainnet',
    family: 'TRON',
    environment: 'MAINNET',
    chainId: 728126428n,
    nativeAssetSymbol: 'TRX',
    nativeAssetName: 'TRX',
    nativeAssetDecimals: 6,
    status: 'ACTIVE',
    explorerUrl: 'https://tronscan.org',
    confirmationBlocks: 1,
    finalityBlocks: 19,
    signingEnabled: false,
    rpcUrls: [
      'https://api.trongrid.io',
    ],
  },
];

export const INITIAL_EVM_NETWORKS = INITIAL_NETWORKS;

export class NetworkRegistry {
  constructor() {
    this.memoryNetworks = new Map();
    for (const net of INITIAL_EVM_NETWORKS) {
      this.memoryNetworks.set(net.networkCode, net);
      this.memoryNetworks.set(String(net.chainId), net);
    }
  }

  /**
   * Initializes and seeds default EVM networks and RPC providers.
   */
  async initialize() {
    return this.seedNetworks();
  }

  /**
   * Idempotently seeds default EVM networks and RPC providers in database.
   */
  async seedNetworks() {
    if (!prisma || !prisma.network) return;

    for (const def of INITIAL_EVM_NETWORKS) {
      const existing = await prisma.network.findUnique({
        where: { networkCode: def.networkCode },
        include: { rpcProviders: true, nativeAssets: true },
      });

      if (!existing) {
        try {
          const net = await prisma.network.create({
            data: {
              networkCode: def.networkCode,
              name: def.name,
              family: def.family,
              environment: def.environment,
              chainId: def.chainId,
              nativeAssetSymbol: def.nativeAssetSymbol,
              nativeAssetName: def.nativeAssetName,
              nativeAssetDecimals: def.nativeAssetDecimals,
              status: def.status,
              explorerUrl: def.explorerUrl,
              confirmationBlocks: def.confirmationBlocks,
              finalityBlocks: def.finalityBlocks,
              rpcProviders: {
                create: def.rpcUrls.map((url, idx) => ({
                  url,
                  priority: idx + 1,
                  healthStatus: 'HEALTHY',
                })),
              },
              nativeAssets: {
                create: {
                  assetId: def.nativeAssetSymbol === 'ETH' && def.environment === 'TESTNET'
                    ? 'ETH_SEPOLIA'
                    : def.nativeAssetSymbol === 'BNB' && def.environment === 'TESTNET'
                    ? 'BNB_TESTNET'
                    : def.nativeAssetSymbol === 'BTC' && def.environment === 'TESTNET'
                    ? 'BTC_TEST'
                    : def.nativeAssetSymbol === 'SOL' && def.environment !== 'MAINNET'
                    ? 'SOL_DEV'
                    : def.nativeAssetSymbol === 'TRX' && def.environment === 'TESTNET'
                    ? 'TRX_NILE'
                    : def.nativeAssetSymbol,
                  symbol: def.nativeAssetSymbol,
                  name: def.nativeAssetName,
                  decimals: def.nativeAssetDecimals,
                  status: 'ACTIVE',
                },
              },
            },
          });
          this.memoryNetworks.set(net.id, net);
          this.memoryNetworks.set(net.networkCode, net);
          this.memoryNetworks.set(String(net.chainId), net);
        } catch (err) {
          if (err.code === 'P2002') {
            const reloaded = await prisma.network.findUnique({
              where: { networkCode: def.networkCode },
            });
            if (reloaded) {
              this.memoryNetworks.set(reloaded.id, reloaded);
              this.memoryNetworks.set(reloaded.networkCode, reloaded);
              this.memoryNetworks.set(String(reloaded.chainId), reloaded);
            }
          } else {
            throw err;
          }
        }
      } else {
        this.memoryNetworks.set(existing.id, existing);
        this.memoryNetworks.set(existing.networkCode, existing);
        this.memoryNetworks.set(String(existing.chainId), existing);
      }
    }
  }

  /**
   * Resolves a network record by ID, networkCode, or chainId.
   */
  async getNetwork(identifier) {
    if (!identifier) {
      throw new NetworkNotFoundError('undefined');
    }

    const idStr = String(identifier).trim();

    // Try in-memory fast lookup
    if (this.memoryNetworks.has(idStr)) {
      return this.memoryNetworks.get(idStr);
    }

    if (prisma && prisma.network) {
      let chainIdBigInt = null;
      try {
        if (/^\d+$/.test(idStr)) {
          chainIdBigInt = BigInt(idStr);
        }
      } catch {}

      const net = await prisma.network.findFirst({
        where: {
          OR: [
            { id: idStr },
            { networkCode: idStr },
            ...(chainIdBigInt ? [{ chainId: chainIdBigInt }] : []),
          ],
        },
        include: { rpcProviders: true, nativeAssets: true },
      });

      if (net) {
        this.memoryNetworks.set(net.id, net);
        this.memoryNetworks.set(net.networkCode, net);
        this.memoryNetworks.set(String(net.chainId), net);
        return net;
      }
    }

    throw new NetworkNotFoundError(idStr);
  }

  /**
   * Lists all registered EVM networks with environment filters.
   */
  async listNetworks(filter = {}) {
    if (prisma && prisma.network) {
      const where = {};
      if (filter.environment) where.environment = filter.environment.toUpperCase();
      if (filter.status) where.status = filter.status.toUpperCase();

      const list = await prisma.network.findMany({
        where,
        include: { rpcProviders: true, nativeAssets: true },
        orderBy: { chainId: 'asc' },
      });

      if (list.length > 0) return list;
    }

    // Fallback to initial matrix
    let items = Array.from(new Set(Array.from(this.memoryNetworks.values())));
    if (filter.environment) {
      items = items.filter((n) => n.environment === filter.environment.toUpperCase());
    }
    return items;
  }
}

export const networkRegistry = new NetworkRegistry();
