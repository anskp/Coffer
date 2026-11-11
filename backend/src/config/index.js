/**
 * @file config/index.js
 * @description Centralized configuration loader for COFFER backend.
 */

import crypto from 'node:crypto';

// Generate default ephemeral keys for Policy Engine if not configured in environment
let policyPrivateKey = process.env.POLICY_ENGINE_PRIVATE_KEY;
let policyPublicKey = process.env.POLICY_ENGINE_PUBLIC_KEY;

if (!policyPrivateKey || !policyPublicKey) {
  const keyPair = crypto.generateKeyPairSync('ed25519');
  policyPrivateKey = keyPair.privateKey.export({ type: 'pkcs8', format: 'pem' });
  policyPublicKey = keyPair.publicKey.export({ type: 'spki', format: 'pem' });
}

export const config = {
  env: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '3000', 10),
  logLevel: process.env.LOG_LEVEL || 'info',

  database: {
    url: process.env.DATABASE_URL || 'mysql://coffer_user:coffer_secret_pass@127.0.0.1:3308/coffer_db',
    indexerUrl: process.env.INDEXER_DATABASE_URL || 'mysql://coffer_indexer:indexer_secret_pass@127.0.0.1:3307/coffer_indexer_db',
  },

  redis: {
    url: process.env.REDIS_URL || 'redis://127.0.0.1:6379',
  },

  policyEngine: {
    privateKey: policyPrivateKey,
    publicKey: policyPublicKey,
  },

  signerGateway: {
    url: process.env.SIGNER_GATEWAY_URL || 'http://localhost:50051',
    timeoutMs: parseInt(process.env.SIGNER_GATEWAY_TIMEOUT_MS || '25000', 10),
  },

  mpcium: {
    nodes: [
      { id: 'node-1', name: 'MPC Node 1 (AWS us-east-1)', url: process.env.MPCIUM_NODE_1_URL || 'http://localhost:8001' },
      { id: 'node-2', name: 'MPC Node 2 (GCP europe-west3)', url: process.env.MPCIUM_NODE_2_URL || 'http://localhost:8002' },
      { id: 'node-3', name: 'MPC Node 3 (On-Prem HSM Tier-4)', url: process.env.MPCIUM_NODE_3_URL || 'http://localhost:8003' },
    ],
    threshold: 2,
    totalShares: 3,
  },

  rpc: {
    ethSepolia: process.env.RPC_ETH_SEPOLIA || 'https://rpc.sepolia.org',
    ethMainnet: process.env.RPC_ETH_MAINNET || 'https://cloudflare-eth.com',
    polygonAmoy: process.env.RPC_POLYGON_AMOY || 'https://rpc-amoy.polygon.technology',
    baseSepolia: process.env.RPC_BASE_SEPOLIA || 'https://sepolia.base.org',
    arbitrumSepolia: process.env.RPC_ARBITRUM_SEPOLIA || 'https://sepolia-rollup.arbitrum.io/rpc',
    bitcoinRpc: {
      host: process.env.BITCOIN_RPC_HOST || '127.0.0.1',
      port: parseInt(process.env.BITCOIN_RPC_PORT || '18332', 10),
      user: process.env.BITCOIN_RPC_USER || 'coffer_btc',
      pass: process.env.BITCOIN_RPC_PASSWORD || 'coffer_btc_pass',
      network: process.env.BITCOIN_NETWORK || 'testnet4',
    },
    solanaRpcUrl: process.env.SOLANA_RPC_URL || 'https://api.devnet.solana.com',
    solanaNetwork: process.env.SOLANA_NETWORK || 'devnet',
  },

  webhooks: {
    defaultTimeoutMs: parseInt(process.env.WEBHOOK_DEFAULT_TIMEOUT_MS || '5000', 10),
    maxRetries: parseInt(process.env.WEBHOOK_MAX_RETRIES || '5', 10),
  },
};

