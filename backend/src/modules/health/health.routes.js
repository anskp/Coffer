/**
 * @file modules/health/health.routes.js
 * @description Health, Liveness, Readiness, and System Telemetry APIs for COFFER.
 */

import express from 'express';
import { prisma } from '../../db.js';
import { mpciumClient } from '../../mpcium/mpciumClient.js';
import { fystackClient } from '../../services/indexer/fystackClient.js';
import { requirePermission } from '../../middleware/rbac.js';

export const publicHealthRouter = express.Router();
export const systemHealthRouter = express.Router();

/**
 * GET /health
 * Public baseline health check
 */
publicHealthRouter.get('/', (req, res) => {
  res.json({
    status: 'OK',
    product: 'COFFER Institutional Custody',
    version: '0.5.0',
    timestamp: new Date().toISOString(),
  });
});

/**
 * GET /health/live
 * Kubernetes / process liveness probe
 */
publicHealthRouter.get('/live', (req, res) => {
  res.json({
    status: 'UP',
    process: 'coffer-api',
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});

/**
 * GET /health/ready
 * Readiness probe testing core database and infrastructure dependencies
 */
publicHealthRouter.get('/ready', async (req, res) => {
  const dependencies = {
    database: 'UNKNOWN',
    transactionalOutbox: 'READY',
  };

  try {
    // Check MySQL via Prisma
    await prisma.$queryRaw`SELECT 1`;
    dependencies.database = 'UP';
  } catch {
    dependencies.database = 'DOWN';
  }

  const isReady = dependencies.database === 'UP';

  return res.status(isReady ? 200 : 503).json({
    status: isReady ? 'READY' : 'NOT_READY',
    timestamp: new Date().toISOString(),
    dependencies,
  });
});

/**
 * GET /v1/system/health
 * Authorized dependency telemetry for operators
 */
systemHealthRouter.get(['/health', '/system/health', '/v1/system/health'], requirePermission('health:read'), async (req, res, next) => {
  try {
    const startTime = Date.now();
    let dbLatencyMs = -1;
    let dbStatus = 'DOWN';

    try {
      await prisma.$queryRaw`SELECT 1`;
      dbLatencyMs = Date.now() - startTime;
      dbStatus = 'UP';
    } catch {
      dbStatus = 'DOWN';
    }

    const [outboxPendingCount, outboxFailedCount, mpcHealth, fystackStatus] = await Promise.all([
      prisma.outboxEvent.count({ where: { published: false } }).catch(() => 0),
      prisma.outboxEvent.count({ where: { published: false, retryCount: { gte: 5 } } }).catch(() => 0),
      mpciumClient.getClusterHealth().catch(() => ({ status: 'UNREACHABLE' })),
      fystackClient.getStatus().catch(() => ({ healthy: false, networks: [] })),
    ]);

    res.json({
      service: 'COFFER Custody Platform',
      version: '0.5.0',
      nodeEnvironment: process.env.NODE_ENV || 'development',
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
      dependencies: {
        database: {
          status: dbStatus,
          latencyMs: dbLatencyMs,
          engine: 'MySQL 8.0 via Prisma',
        },
        fystackIndexer: {
          status: fystackStatus?.networks?.length > 0 ? 'HEALTHY' : (fystackStatus?.error ? 'DOWN' : 'INITIALIZING'),
          engine: 'Fystack Multi-Chain Indexer',
          activeNetworks: fystackStatus?.networks?.map((n) => n.network_id) || [],
          version: fystackStatus?.version || '1.0.0',
        },
        transactionalOutbox: {
          pendingEvents: outboxPendingCount,
          failedEvents: outboxFailedCount,
          status: outboxFailedCount > 0 ? 'ATTENTION_NEEDED' : 'HEALTHY',
        },
        mpcCluster: mpcHealth,
      },
    });
  } catch (err) {
    next(err);
  }
});
