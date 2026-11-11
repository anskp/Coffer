/**
 * @file routes/fireblocks/webhooks.js
 * @description Fireblocks v2 compatible Webhook management endpoints.
 */

import express from 'express';
import crypto from 'node:crypto';
import { prisma } from '../../db.js';

export const webhooksRouter = express.Router();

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
      events: w.events,
      status: w.status,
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
    const { url, events = ['TRANSACTION_STATUS_UPDATED', 'TRANSACTION_COMPLETED'] } = req.body;
    const secret = crypto.randomBytes(24).toString('hex');

    const ep = await prisma.webhookEndpoint.create({
      data: {
        tenantId: req.tenantId,
        url,
        secret,
        events,
        status: 'ACTIVE',
      },
    });

    res.status(201).json({
      id: ep.id,
      url: ep.url,
      secret,
      events: ep.events,
      status: ep.status,
    });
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

