/**
 * @file routes/fireblocks/webhooks.js
 * @description Fireblocks v2 compatible Webhook management endpoints.
 */

import express from 'express';
import crypto from 'node:crypto';
import { prisma } from '../../db.js';
import { webhookDeliveryWorker } from '../../services/webhooks/webhookDeliveryWorker.js';
import { requireScope } from '../../middleware/developerAuth.js';

export const webhooksRouter = express.Router();

// Apply requireScope('webhooks:manage') across webhook routes for developer API keys
webhooksRouter.use(requireScope('webhooks:manage'));

/**
 * GET /v1/webhooks
 */
webhooksRouter.get(['/webhooks', '/v1/webhooks'], async (req, res, next) => {
  try {
    const list = await prisma.webhookEndpoint.findMany({
      where: { tenantId: req.tenantId },
    });
    res.json(list.map((w) => ({
      id: w.id,
      url: w.url,
      events: w.eventFilters,
      enabled: w.enabled,
      status: w.enabled ? 'ACTIVE' : 'DISABLED',
      createdAt: w.createdAt,
    })));
  } catch (err) {
    next(err);
  }
});

/**
 * POST /v1/webhooks
 */
webhooksRouter.post(['/webhooks', '/v1/webhooks'], async (req, res, next) => {
  try {
    const { url, events = ['*'] } = req.body;
    if (!url) {
      return res.status(400).json({ error: 'url is required' });
    }

    await webhookDeliveryWorker.validateEgressUrl(url);

    const secret = crypto.randomBytes(24).toString('hex');
    const ep = await prisma.webhookEndpoint.create({
      data: {
        tenantId: req.tenantId,
        url,
        secret,
        eventFilters: events,
        enabled: true,
      },
    });

    res.status(201).json({
      id: ep.id,
      url: ep.url,
      secret,
      events: ep.eventFilters,
      status: 'ACTIVE',
      createdAt: ep.createdAt,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /v1/webhooks/deliveries
 */
webhooksRouter.get(['/webhooks/deliveries', '/v1/webhooks/deliveries'], async (req, res, next) => {
  try {
    const deliveries = await prisma.webhookDelivery.findMany({
      where: { endpoint: { tenantId: req.tenantId } },
      orderBy: { deliveredAt: 'desc' },
      take: 50,
      include: { endpoint: { select: { url: true } } },
    });
    res.json(deliveries);
  } catch (err) {
    next(err);
  }
});

/**
 * POST /v1/webhooks/process
 */
webhooksRouter.post(['/webhooks/process', '/v1/webhooks/process'], async (req, res, next) => {
  try {
    const processed = await webhookDeliveryWorker.processOutbox();
    res.json({ success: true, processedEvents: processed });
  } catch (err) {
    next(err);
  }
});

/**
 * DELETE /v1/webhooks/:webhookId
 */
webhooksRouter.delete(['/webhooks/:webhookId', '/v1/webhooks/:webhookId'], async (req, res, next) => {
  try {
    await prisma.webhookEndpoint.delete({ where: { id: req.params.webhookId } });
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

