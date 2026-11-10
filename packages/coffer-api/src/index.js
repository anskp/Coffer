/**
 * @file index.js
 * @description Main HTTP server entrypoint for COFFER API.
 */

import { createApp } from './app.js';
import { config } from './config/index.js';
import { PrismaClient } from '@prisma/client';
import { MpciumSignerAdapter, MockSignerAdapter } from '@coffer/signer-gateway';

const prisma = new PrismaClient();

// Initialize Signer Provider based on configuration
let signerProvider;
if (config.signerProviderType === 'mpcium') {
  signerProvider = new MpciumSignerAdapter({
    mpciumEndpoint: config.signerGatewayUrl,
  });
  console.log(`[SIGNER] Initialized MPCIUM Signer Adapter connecting to ${config.signerGatewayUrl}`);
} else {
  signerProvider = new MockSignerAdapter();
  console.log('[SIGNER] Initialized Mock Signer Adapter (In-Memory Testing)');
}

const app = createApp({
  prismaClient: prisma,
  signerProvider,
});

app.listen(config.port, () => {
  console.log(`[COFFER API] Server running on port ${config.port} (env: ${config.env})`);
  console.log(`[COFFER API] Fireblocks Facade active at http://localhost:${config.port}/v1`);
});

