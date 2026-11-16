/**
 * @file config/index.js
 * @description Centralized configuration loader for COFFER backend.
 */

import crypto from 'node:crypto';

const DEFAULT_POLICY_PRIVATE_KEY = `-----BEGIN PRIVATE KEY-----
MC4CAQAwBQYDK2VwBCIEIEdicgecWUnK3e4GiLqsVFBJpM9HB4isrWmSPk6lI7tS
-----END PRIVATE KEY-----`;

const DEFAULT_POLICY_PUBLIC_KEY = `-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEAWdmEZlksTjhgiaMncAWnwt9Y/K3oxQ6iDHGkFInRiUQ=
-----END PUBLIC KEY-----`;

let policyPrivateKey = process.env.POLICY_ENGINE_PRIVATE_KEY || DEFAULT_POLICY_PRIVATE_KEY;
let policyPublicKey = process.env.POLICY_ENGINE_PUBLIC_KEY || DEFAULT_POLICY_PUBLIC_KEY;

export const config = {
  env: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '3000', 10),
  logLevel: process.env.LOG_LEVEL || 'info',

  database: {
    url: process.env.DATABASE_URL || 'mysql://coffer_user:coffer_secret_pass@127.0.0.1:3308/coffer_db',
  },

  indexer: {
    postgresUrl: process.env.INDEXER_POSTGRES_URL || 'postgres://postgres:postgres@127.0.0.1:5432/postgres',
    natsUrl: process.env.NATS_URL || 'nats://127.0.0.1:4222',
    statusUrl: process.env.INDEXER_STATUS_URL || 'http://127.0.0.1:8088/status',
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
    timeoutMs: parseInt(process.env.SIGNER_GATEWAY_TIMEOUT_MS || '1500', 10),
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

