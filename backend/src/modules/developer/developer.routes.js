/**
 * @file modules/developer/developer.routes.js
 * @description Developer Platform API routes for applications, scoped API keys, webhooks, and metrics.
 */

import express from 'express';
import crypto from 'node:crypto';
import { developerService, VALID_SCOPES } from '../../services/developer/developerService.js';
import { webhookDeliveryWorker } from '../../services/webhooks/webhookDeliveryWorker.js';

export const developerRouter = express.Router();

/**
 * GET /v1/developer/scopes
 * Lists all valid permission scopes supported by the platform.
 */
developerRouter.get(['/developer/scopes', '/v1/developer/scopes'], (req, res) => {
  const scopeDescriptions = {
    'wallets:read': 'Query vaults, wallets, balances, and multi-chain deposit addresses',
    'wallets:write': 'Provision new vault accounts and derive multi-chain deposit addresses',
    'transfers:read': 'Query transaction intents, histories, fee estimates, and broadcast hashes',
    'transfers:create': 'Create new transaction intents (subject to TAP policy evaluation)',
    'transfers:approve': 'Record authorized quorum approval decisions',
    'webhooks:manage': 'Register webhook endpoints, view logs, and trigger test events',
    'audit:read': 'Query immutable audit logs and state transition history',
  };

  res.json({
    scopes: VALID_SCOPES.map((s) => ({
      scope: s,
      description: scopeDescriptions[s] || s,
    })),
  });
});

/**
 * GET /v1/developer/applications
 * List all developer applications for the tenant.
 */
developerRouter.get(['/developer/applications', '/v1/developer/applications'], async (req, res, next) => {
  try {
    const tenantId = req.tenantId || 'default-tenant';
    const apps = await developerService.listApplications(tenantId);
    res.json(apps);
  } catch (err) {
    next(err);
  }
});

/**
 * POST /v1/developer/applications
 * Creates a new developer application.
 */
developerRouter.post(['/developer/applications', '/v1/developer/applications'], async (req, res, next) => {
  try {
    const tenantId = req.tenantId || 'default-tenant';
    const { name, description, environment = 'SANDBOX', rateLimitRpm = 600 } = req.body;

    if (!name) {
      return res.status(400).json({ message: 'Missing required field: name', code: 40001 });
    }

    const app = await developerService.createApplication({
      tenantId,
      name,
      description,
      environment,
      rateLimitRpm,
    });

    res.status(201).json(app);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /v1/developer/applications/:id
 * Retrieves application details, API keys, and webhook endpoints.
 */
developerRouter.get(['/developer/applications/:id', '/v1/developer/applications/:id'], async (req, res, next) => {
  try {
    const app = await developerService.getApplication(req.params.id);
    if (!app) {
      return res.status(404).json({ message: 'Developer application not found', code: 40401 });
    }
    res.json(app);
  } catch (err) {
    next(err);
  }
});

/**
 * POST /v1/developer/applications/:id/keys
 * Generates a new cryptographically secure API key with granular scopes.
 * Returns the raw token string ONLY ONCE.
 */
developerRouter.post(['/developer/applications/:id/keys', '/v1/developer/applications/:id/keys'], async (req, res, next) => {
  try {
    const { id } = req.params;
    const { name, scopes = ['wallets:read'], expiresAt } = req.body;

    if (!name) {
      return res.status(400).json({ message: 'Missing required field: name', code: 40001 });
    }

    const key = await developerService.createApiKey({
      applicationId: id,
      name,
      scopes,
      expiresAt,
    });

    res.status(201).json({
      ...key,
      apiKey: key.rawApiKey,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * DELETE /v1/developer/applications/:id/keys/:keyId
 * Revokes an API key.
 */
developerRouter.delete(['/developer/applications/:id/keys/:keyId', '/v1/developer/applications/:id/keys/:keyId'], async (req, res, next) => {
  try {
    const { keyId } = req.params;
    const result = await developerService.revokeApiKey(keyId);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /v1/developer/applications/:id/metrics
 * Returns usage volume, latency, and recent event logs.
 */
developerRouter.get(['/developer/applications/:id/metrics', '/v1/developer/applications/:id/metrics'], async (req, res, next) => {
  try {
    const { id } = req.params;
    const metrics = await developerService.getApplicationMetrics(id);
    res.json(metrics);
  } catch (err) {
    next(err);
  }
});

/**
 * POST /v1/developer/webhooks/test-dispatch
 * Dispatches or simulates a test webhook event for developers to verify signature validation.
 */
developerRouter.post(['/developer/webhooks/test-dispatch', '/v1/developer/webhooks/test-dispatch'], async (req, res, next) => {
  try {
    const { url, secret = 'coffer_webhook_secret_default', applicationId, eventType = 'test.ping', customPayload } = req.body;

    const testEvent = {
      id: 'test-evt-' + Date.now(),
      type: eventType,
      eventType,
      applicationId: applicationId || null,
      tenantId: req.tenantId || 'default-tenant',
      payload: customPayload || {
        message: 'COFFER Developer Webhook Verification Test',
        timestamp: new Date().toISOString(),
      },
    };

    const signature = crypto
      .createHmac('sha256', secret)
      .update(JSON.stringify(testEvent))
      .digest('hex');

    if (url) {
      const delivery = await webhookDeliveryWorker.deliverToEndpoint(
        { url, secret, id: 'temp-test-endpoint' },
        testEvent
      );

      return res.json({
        success: delivery.success,
        statusCode: delivery.statusCode,
        signature,
        simulatedEvent: testEvent,
        deliveredAt: new Date().toISOString(),
      });
    }

    // If no URL specified, return simulated event and calculated HMAC signature for client testing
    res.json({
      success: true,
      signature,
      simulatedEvent: testEvent,
      generatedAt: new Date().toISOString(),
    });
  } catch (err) {
    next(err);
  }
});
