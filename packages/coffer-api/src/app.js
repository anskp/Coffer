/**
 * @file app.js
 * @description Configures Express middlewares, Fireblocks API Facade, and COFFER Custody Console.
 */

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { correlationMiddleware } from './middleware/correlation.js';
import { fireblocksAuthMiddleware } from './middleware/fireblocksAuth.js';
import { idempotencyMiddleware } from './middleware/idempotency.js';
import { errorHandlerMiddleware } from './middleware/errorHandler.js';

import { createVaultsRouter } from './routes/fireblocks/vaults.js';
import { createTransactionsRouter } from './routes/fireblocks/transactions.js';
import { createTapRouter } from './routes/fireblocks/tap.js';
import { createMiscRouter } from './routes/fireblocks/misc.js';
import { createConsoleRouter } from './routes/console/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Enable JSON serialization of BigInt fields from Prisma
BigInt.prototype.toJSON = function () {
  return this.toString();
};

export function createApp({ prismaClient = null, signerProvider = null } = {}) {
  const app = express();

  // Basic security and parsing
  app.use(
    helmet({
      contentSecurityPolicy: false, // Permit CDN scripts (Tailwind, Fonts) for the Console
    })
  );
  app.use(cors());

  // Capture raw body for Fireblocks JWT SHA-256 bodyHash validation
  app.use(
    express.json({
      verify: (req, res, buf) => {
        req.rawBody = buf.toString('utf8');
      },
    })
  );

  // Correlation tracking
  app.use(correlationMiddleware);

  // 1. Static Web Console (Fireblocks Console Alternative)
  const publicDir = path.join(__dirname, '../public');
  app.use(express.static(publicDir));

  // 2. Unauthenticated System Endpoints
  app.get('/health', (req, res) => {
    res.json({
      status: 'UP',
      product: 'COFFER Digital Asset Custody Platform',
      version: '0.5.0',
      timestamp: new Date().toISOString(),
    });
  });

  // 3. Dedicated Console REST API (Powers the Web Portal)
  app.use('/api/console', createConsoleRouter(prismaClient, signerProvider));

  // 4. Authenticated Fireblocks Platform API Facade
  const authMiddleware = fireblocksAuthMiddleware(prismaClient);
  const idempMiddleware = idempotencyMiddleware(prismaClient);

  const vaultsRouter = createVaultsRouter(prismaClient, signerProvider);
  const txRouter = createTransactionsRouter(prismaClient, signerProvider);
  const tapRouter = createTapRouter(prismaClient);
  const miscRouter = createMiscRouter(prismaClient);

  // Standard relative paths per Fireblocks Reference
  app.use('/vault', authMiddleware, idempMiddleware, vaultsRouter);
  app.use('/transactions', authMiddleware, idempMiddleware, txRouter);
  app.use('/tap', authMiddleware, tapRouter);
  app.use('/', miscRouter);

  // Mount under /v1 prefix as well for SDK compatibility
  app.use('/v1/vault', authMiddleware, idempMiddleware, vaultsRouter);
  app.use('/v1/transactions', authMiddleware, idempMiddleware, txRouter);
  app.use('/v1/tap', authMiddleware, tapRouter);
  app.use('/v1', miscRouter);

  // Centralized Error Handling
  app.use(errorHandlerMiddleware);

  return app;
}
