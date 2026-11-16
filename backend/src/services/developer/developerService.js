/**
 * @file services/developer/developerService.js
 * @description Core service for Developer Applications, Scoped API Keys, and Developer Metrics.
 * Implements COFFER Developer Platform specifications:
 * - Developer Application lifecycle (Sandbox and Production environments)
 * - Cryptographically secure API key generation (coff_live_ / coff_test_) with SHA-256 hashing
 * - Granular permission scope enforcement
 * - Usage analytics and event logging
 */

import crypto from 'node:crypto';
import { prisma } from '../../db.js';

export const VALID_SCOPES = [
  'wallets:read',
  'wallets:write',
  'transfers:read',
  'transfers:create',
  'transfers:approve',
  'webhooks:manage',
  'audit:read',
];

export class DeveloperService {
  /**
   * Creates a new Developer Application for a tenant.
   */
  async createApplication({
    tenantId,
    workspaceId = null,
    name,
    description = null,
    environment = 'SANDBOX',
    rateLimitRpm = 600,
  }) {
    if (!tenantId || !name) {
      throw new Error('tenantId and name are required');
    }

    const env = environment.toUpperCase() === 'PRODUCTION' ? 'PRODUCTION' : 'SANDBOX';

    if (prisma && prisma.developerApplication) {
      return prisma.developerApplication.create({
        data: {
          tenantId,
          workspaceId,
          name: name.trim(),
          description: description?.trim() || null,
          environment: env,
          rateLimitRpm: Number(rateLimitRpm) || 600,
          status: 'ACTIVE',
        },
        include: {
          apiKeys: true,
          webhookEndpoints: true,
        },
      });
    }

    return {
      id: crypto.randomUUID(),
      tenantId,
      workspaceId,
      name,
      description,
      environment: env,
      rateLimitRpm,
      status: 'ACTIVE',
      apiKeys: [],
      webhookEndpoints: [],
    };
  }

  /**
   * Lists all developer applications for a tenant.
   */
  async listApplications(tenantId) {
    if (!prisma || !prisma.developerApplication) return [];

    return prisma.developerApplication.findMany({
      where: { tenantId },
      include: {
        apiKeys: {
          select: {
            id: true,
            keyPrefix: true,
            name: true,
            scopes: true,
            status: true,
            lastUsedAt: true,
            createdAt: true,
          },
        },
        webhookEndpoints: {
          select: {
            id: true,
            url: true,
            enabled: true,
            eventFilters: true,
          },
        },
        _count: {
          select: { eventLogs: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Retrieves a single application with key metadata and webhooks.
   */
  async getApplication(id) {
    if (!prisma || !prisma.developerApplication) return null;

    return prisma.developerApplication.findUnique({
      where: { id },
      include: {
        apiKeys: {
          select: {
            id: true,
            keyPrefix: true,
            name: true,
            scopes: true,
            status: true,
            lastUsedAt: true,
            expiresAt: true,
            createdAt: true,
          },
        },
        webhookEndpoints: true,
      },
    });
  }

  /**
   * Generates a new cryptographically secure API key with granular scopes.
   * The raw API key is returned ONLY once in this response.
   */
  async createApiKey({ applicationId, name, scopes = ['wallets:read'], expiresAt = null }) {
    if (!applicationId || !name) {
      throw new Error('applicationId and name are required');
    }

    const app = await prisma.developerApplication.findUnique({
      where: { id: applicationId },
    });

    if (!app) {
      throw new Error(`Developer Application ${applicationId} not found`);
    }

    // Validate scopes
    const validScopes = scopes.filter((s) => VALID_SCOPES.includes(s));
    if (validScopes.length === 0) {
      throw new Error(`At least one valid scope required from: ${VALID_SCOPES.join(', ')}`);
    }

    // Prefix determined by environment
    const prefix = app.environment === 'PRODUCTION' ? 'coff_live_' : 'coff_test_';
    const secretRandom = crypto.randomBytes(32).toString('hex');
    const rawApiKey = `${prefix}${secretRandom}`;
    const keyHash = crypto.createHash('sha256').update(rawApiKey).digest('hex');

    const apiKey = await prisma.developerApiKey.create({
      data: {
        applicationId,
        keyPrefix: prefix,
        keyHash,
        name: name.trim(),
        scopes: validScopes,
        status: 'ACTIVE',
        expiresAt: expiresAt ? new Date(expiresAt) : null,
      },
    });

    return {
      id: apiKey.id,
      applicationId,
      name: apiKey.name,
      keyPrefix: prefix,
      prefix,
      scopes: apiKey.scopes,
      status: apiKey.status,
      createdAt: apiKey.createdAt,
      apiKey: rawApiKey,
      rawApiKey, // ONLY RETURNED UPON INITIAL CREATION
    };
  }

  /**
   * Revokes an active API key immediately.
   */
  async revokeApiKey(keyId) {
    if (!prisma || !prisma.developerApiKey) return { success: true };

    const updated = await prisma.developerApiKey.update({
      where: { id: keyId },
      data: { status: 'REVOKED' },
    });

    return { success: true, id: updated.id, status: updated.status };
  }

  /**
   * Authenticates a raw API key token.
   * Returns application context and permitted scopes if valid.
   */
  async authenticateApiKey(rawKey) {
    if (!rawKey || typeof rawKey !== 'string') {
      return { valid: false, error: 'Missing API key' };
    }

    const keyHash = crypto.createHash('sha256').update(rawKey.trim()).digest('hex');

    if (!prisma || !prisma.developerApiKey) {
      return { valid: false, error: 'Database uninitialized' };
    }

    const apiKey = await prisma.developerApiKey.findUnique({
      where: { keyHash },
      include: { application: true },
    });

    if (!apiKey) {
      return { valid: false, error: 'Invalid API key' };
    }

    if (apiKey.status !== 'ACTIVE') {
      return { valid: false, error: 'API key is revoked' };
    }

    if (apiKey.expiresAt && apiKey.expiresAt < new Date()) {
      return { valid: false, error: 'API key has expired' };
    }

    if (apiKey.application?.status !== 'ACTIVE') {
      return { valid: false, error: 'Developer application is suspended' };
    }

    // Async touch lastUsedAt without blocking
    prisma.developerApiKey.update({
      where: { id: apiKey.id },
      data: { lastUsedAt: new Date() },
    }).catch(() => {});

    return {
      valid: true,
      apiKeyId: apiKey.id,
      application: apiKey.application,
      tenantId: apiKey.application.tenantId,
      environment: apiKey.application.environment,
      scopes: apiKey.scopes || [],
    };
  }

  /**
   * Records an API metric event log.
   */
  async recordEventLog({ applicationId, apiKeyId = null, endpoint, method, statusCode, durationMs, ipAddress = null }) {
    if (!prisma || !prisma.developerEventLog || !applicationId) return;

    await prisma.developerEventLog.create({
      data: {
        applicationId,
        apiKeyId,
        endpoint,
        method,
        statusCode,
        durationMs,
        ipAddress,
      },
    }).catch(() => {});
  }

  /**
   * Computes telemetry and health metrics for a developer application.
   */
  async getApplicationMetrics(applicationId) {
    if (!prisma || !prisma.developerEventLog) {
      return { totalRequests: 0, avgLatencyMs: 0, successRate: '100%' };
    }

    const logs = await prisma.developerEventLog.findMany({
      where: { applicationId },
      orderBy: { createdAt: 'desc' },
      take: 500,
    });

    const totalRequests = logs.length;
    if (totalRequests === 0) {
      return { totalRequests: 0, avgLatencyMs: 0, successRate: '100%', logs: [] };
    }

    const totalLatency = logs.reduce((acc, l) => acc + l.durationMs, 0);
    const successCount = logs.filter((l) => l.statusCode >= 200 && l.statusCode < 400).length;
    const avgLatency = Math.round(totalLatency / totalRequests);
    const recent = logs.slice(0, 50);

    return {
      totalRequests,
      totalCalls: totalRequests,
      avgLatencyMs: avgLatency,
      averageDurationMs: avgLatency,
      successRate: `${((successCount / totalRequests) * 100).toFixed(1)}%`,
      recentLogs: recent,
      recentEvents: recent,
    };
  }
}

export const developerService = new DeveloperService();
