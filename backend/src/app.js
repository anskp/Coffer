/**
 * @file app.js
 * @description Express Application Assembly for COFFER Custody Server.
 * Integrates Fireblocks API Facade and Console Management APIs.
 */

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';

// Core Middlewares
import { correlationMiddleware } from './middleware/correlation.js';
import { errorHandler } from './middleware/errorHandler.js';
import { fireblocksAuth } from './middleware/fireblocksAuth.js';
import { idempotencyMiddleware } from './middleware/idempotency.js';

// Fireblocks Facade Routers
import { vaultsRouter } from './routes/fireblocks/vaults.js';
import { transactionsRouter } from './routes/fireblocks/transactions.js';
import { feesRouter } from './routes/fireblocks/fees.js';
import { gasStationRouter } from './routes/fireblocks/gasStation.js';
import { walletsRouter } from './routes/fireblocks/wallets.js';
import { tapRouter } from './routes/fireblocks/tap.js';
import { usersRouter } from './routes/fireblocks/users.js';
import { webhooksRouter } from './routes/fireblocks/webhooks.js';
import { miscRouter } from './routes/fireblocks/misc.js';

// Institutional Console Router
import { consoleRouter } from './routes/console/index.js';

export const app = express();

// Security & Parsing
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(correlationMiddleware);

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

