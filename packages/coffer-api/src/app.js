/**
 * @file app.js
 * @description Configures and mounts Express middlewares and routes for COFFER API.
 */

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';

import { correlationMiddleware } from './middleware/correlation.js';
import { fireblocksAuthMiddleware } from './middleware/fireblocksAuth.js';
import { idempotencyMiddleware } from './middleware/idempotency.js';
import { errorHandlerMiddleware } from './middleware/errorHandler.js';

import { createVaultsRouter } from './routes/fireblocks/vaults.js';
import { createTransactionsRouter } from './routes/fireblocks/transactions.js';
import { createTapRouter } from './routes/fireblocks/tap.js';
import { createMiscRouter } from './routes/fireblocks/misc.js';

export function createApp({ prismaClient = null, signerProvider = null } = {}) {
  const app = express();

  // Basic security and parsing
  app.use(helmet());
  app.use(cors());

  // Capture raw body for JWT SHA-256 bodyHash validation
  app.use(
    express.json({
      verify: (req, res, buf) => {
        req.rawBody = buf.toString('utf8');
      },
    })
  );

  // Correlation tracking
  app.use(correlationMiddleware);

  // Health check endpoint (unauthenticated)
  app.get('/health', (req, res) => {
    res.json({
      status: 'UP',
      product: 'COFFER Digital Asset Custody Platform',
      version: '0.5.0',
      timestamp: new Date().toISOString(),
    });
  });

  // Authentication & Idempotency
  app.use(fireblocksAuthMiddleware(prismaClient));
  app.use(idempotencyMiddleware(prismaClient));

  // Mount Fireblocks Facade Routes (Direct relative paths per Fireblocks Reference)
  app.use('/vault', createVaultsRouter(prismaClient, signerProvider));
  app.use('/transactions', createTransactionsRouter(prismaClient, signerProvider));
  app.use('/tap', createTapRouter(prismaClient));
  app.use('/', createMiscRouter(prismaClient));

  // Mount under /v1 prefix as well for SDK compatibility
  app.use('/v1/vault', createVaultsRouter(prismaClient, signerProvider));
  app.use('/v1/transactions', createTransactionsRouter(prismaClient, signerProvider));
  app.use('/v1/tap', createTapRouter(prismaClient));
  app.use('/v1', createMiscRouter(prismaClient));

  // Centralized Error Handling
  app.use(errorHandlerMiddleware);

  return app;
}

