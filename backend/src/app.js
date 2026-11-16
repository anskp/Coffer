/**
 * @file app.js
 * @description Express Application Assembly for COFFER Custody Server.
 * Integrates Modular Fireblocks API Facade, Console Management APIs, Identity/RBAC, and OpenAPI Docs.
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
import { authRouter } from './modules/auth/auth.routes.js';
import { workspacesRouter } from './modules/workspaces/workspaces.routes.js';
import { usersRouter } from './modules/users/users.routes.js';
import { groupsRouter } from './modules/groups/groups.routes.js';
import { rolesRouter } from './modules/roles/roles.routes.js';
import { apiPrincipalsRouter } from './modules/api-principals/apiPrincipals.routes.js';
import { auditRouter } from './modules/audit/audit.routes.js';
import { publicHealthRouter, systemHealthRouter } from './modules/health/health.routes.js';

import { vaultsRouter } from './modules/vaults/vaults.routes.js';
import { transactionsRouter } from './modules/transactions/transactions.routes.js';
import { feesRouter } from './modules/fees/fees.routes.js';
import { gasStationRouter } from './modules/gas-station/gasStation.routes.js';
import { walletsRouter } from './modules/wallets/wallets.routes.js';
import { tapRouter } from './modules/tap/tap.routes.js';
import { webhooksRouter } from './modules/webhooks/webhooks.routes.js';
import { miscRouter } from './modules/misc/misc.routes.js';
import { mpcRouter } from './modules/mpc/mpc.routes.js';
import { networksRouter } from './modules/networks/networks.routes.js';
import { depositsRouter } from './modules/deposits/deposits.routes.js';
import { indexerRouter } from './modules/indexer/indexer.routes.js';
import { emergencyRouter } from './modules/emergency/emergency.routes.js';
import { allowlistRouter } from './modules/allowlist/allowlist.routes.js';
import { approvalsRouter } from './modules/approvals/approvals.routes.js';
import { compatibilityRouter } from './modules/compatibility/compatibility.routes.js';
import { developerRouter } from './modules/developer/developer.routes.js';
import { developerAuthMiddleware } from './middleware/developerAuth.js';
import { internalSignerRouter } from './modules/signer/signer.routes.js';
import { consoleRouter } from './modules/console/console.routes.js';
import { openapiRouter } from './modules/openapi/index.js';

export const app = express();

// Security & Parsing
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(correlationMiddleware);
app.use(developerAuthMiddleware);

// Public Health Probes (Unauthenticated: /health, /health/live, /health/ready)
app.use('/health', publicHealthRouter);

// Public OpenAPI & Documentation Endpoints
app.use('/', openapiRouter);

// Public Authentication Endpoints
app.use(['/auth', '/v1/auth'], authRouter);

// Internal Signer Gateway Service Boundary (Internal mTLS / service authentication)
app.use('/internal/v1', internalSignerRouter);

// Institutional Console Management API
app.use('/api/console', consoleRouter);

// Fireblocks Platform & Institutional Custody APIs (Dual Mount: / and /v1/)
const fireblocksMiddleware = [fireblocksAuth, idempotencyMiddleware()];

app.use('/', fireblocksMiddleware, workspacesRouter);
app.use('/', fireblocksMiddleware, usersRouter);
app.use('/', fireblocksMiddleware, groupsRouter);
app.use('/', fireblocksMiddleware, rolesRouter);
app.use('/', fireblocksMiddleware, apiPrincipalsRouter);
app.use('/', fireblocksMiddleware, auditRouter);
app.use('/', fireblocksMiddleware, systemHealthRouter);

app.use('/', fireblocksMiddleware, vaultsRouter);
app.use('/', fireblocksMiddleware, transactionsRouter);
app.use('/', fireblocksMiddleware, feesRouter);
app.use('/', fireblocksMiddleware, gasStationRouter);
app.use('/', fireblocksMiddleware, walletsRouter);
app.use('/', fireblocksMiddleware, tapRouter);
app.use('/', fireblocksMiddleware, webhooksRouter);
app.use('/', fireblocksMiddleware, miscRouter);
app.use('/', fireblocksMiddleware, mpcRouter);
app.use('/', fireblocksMiddleware, networksRouter);
app.use('/', fireblocksMiddleware, depositsRouter);
app.use('/', fireblocksMiddleware, indexerRouter);
app.use('/', fireblocksMiddleware, emergencyRouter);
app.use('/', fireblocksMiddleware, allowlistRouter);
app.use('/', fireblocksMiddleware, approvalsRouter);
app.use('/', fireblocksMiddleware, compatibilityRouter);
app.use('/', fireblocksMiddleware, developerRouter);

// Global Error Handler
app.use(errorHandler);
