/**
 * @file app.js
 * @description Express Application Assembly for COFFER Custody Server.
 * Integrates Modular Fireblocks API Facade, Console Management APIs, and OpenAPI Docs.
 */

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';

// Core Middlewares
import { correlationMiddleware } from './middleware/correlation.js';
import { errorHandler } from './middleware/errorHandler.js';
import { fireblocksAuth } from './middleware/fireblocksAuth.js';
import { idempotencyMiddleware } from './middleware/idempotency.js';

// Modular Domain Routers & Schemas
import { vaultsRouter } from './modules/vaults/vaults.routes.js';
import { transactionsRouter } from './modules/transactions/transactions.routes.js';
import { feesRouter } from './modules/fees/fees.routes.js';
import { gasStationRouter } from './modules/gas-station/gasStation.routes.js';
import { walletsRouter } from './modules/wallets/wallets.routes.js';
import { tapRouter } from './modules/tap/tap.routes.js';
import { usersRouter } from './modules/users/users.routes.js';
import { webhooksRouter } from './modules/webhooks/webhooks.routes.js';
import { miscRouter } from './modules/misc/misc.routes.js';
import { consoleRouter } from './modules/console/console.routes.js';
import { openapiRouter } from './modules/openapi/index.js';

export const app = express();

// Security & Parsing
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(correlationMiddleware);

// Public OpenAPI & Documentation Endpoints
app.use('/', openapiRouter);

// Public Health Probe
app.get('/health', (req, res) => {
  res.json({
    status: 'OK',
    product: 'COFFER Institutional Custody',
    version: '0.5.0',
    timestamp: new Date().toISOString(),
  });
});

// Institutional Console Management API
app.use('/api/console', consoleRouter);

// Fireblocks Platform API Facade (Dual Mount: / and /v1/)
const fireblocksMiddleware = [fireblocksAuth, idempotencyMiddleware()];

app.use('/', fireblocksMiddleware, vaultsRouter);
app.use('/', fireblocksMiddleware, transactionsRouter);
app.use('/', fireblocksMiddleware, feesRouter);
app.use('/', fireblocksMiddleware, gasStationRouter);
app.use('/', fireblocksMiddleware, walletsRouter);
app.use('/', fireblocksMiddleware, tapRouter);
app.use('/', fireblocksMiddleware, usersRouter);
app.use('/', fireblocksMiddleware, webhooksRouter);
app.use('/', fireblocksMiddleware, miscRouter);

// Global Error Handler
app.use(errorHandler);
