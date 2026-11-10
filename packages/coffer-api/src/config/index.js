/**
 * @file config/index.js
 * @description Centralized configuration loader for COFFER API
 */

export const config = {
  env: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '3000', 10),
  isDev: (process.env.NODE_ENV || 'development') === 'development',

  databaseUrl: process.env.DATABASE_URL || 'mysql://coffer_user:coffer_secret_pass@127.0.0.1:3308/coffer_db',
  redisUrl: process.env.REDIS_URL || 'redis://127.0.0.1:6379',

  // Policy Engine authorization signing keys
  policyEnginePublicKey: process.env.POLICY_ENGINE_PUBLIC_KEY || '',
  policyEnginePrivateKey: process.env.POLICY_ENGINE_PRIVATE_KEY || '',

  // Signer Gateway / MPCIUM config
  signerGatewayUrl: process.env.SIGNER_GATEWAY_URL || 'http://127.0.0.1:8080',
  signerProviderType: process.env.SIGNER_PROVIDER_TYPE || 'mock', // 'mpcium' | 'mock'

  // Security
  jwtClockToleranceSec: 30,
  jwtMaxTtlSec: 60,
};

