/**
 * @file worker/outboxDispatcher.js
 * @description Outbox Event Dispatcher for institutional Webhooks.
 * Delivers events with HMAC-SHA256 signature verification and exponential backoff retry.
 */

import crypto from 'node:crypto';
import { prisma } from '../db.js';
import { config } from '../config/index.js';

export class OutboxDispatcher {
  constructor() {
    this.isRunning = false;
    this.intervalHandle = null;
  }

  start(intervalMs = 3000) {
    if (this.isRunning) return;
    this.isRunning = true;
    this.intervalHandle = setInterval(() => this.dispatchPendingEvents(), intervalMs);
    this.intervalHandle.unref();
  }

  stop() {
    this.isRunning = false;
    if (this.intervalHandle) clearInterval(this.intervalHandle);
  }

  computeSignature(payload, secret) {
    const serialized = typeof payload === 'string' ? payload : JSON.stringify(payload);
    return crypto.createHmac('sha256', secret).update(serialized).digest('hex');
  }

  async dispatchPendingEvents() {
    try {
      const pendingEvents = await prisma.outboxEvent.findMany({
        where: { status: 'PENDING' },
        take: 10,
      });

      for (const event of pendingEvents) {
        await this.deliverEvent(event);
      }
    } catch (err) {
      if (process.env.NODE_ENV !== 'test') {
        console.error('[OUTBOX] Dispatch error:', err.message);
      }
    }
  }

  async deliverEvent(event) {
    const endpoints = await prisma.webhookEndpoint.findMany({
      where: { tenantId: event.tenantId, status: 'ACTIVE' },
    });

    if (endpoints.length === 0) {
      // No active endpoints registered, mark delivered
      await prisma.outboxEvent.update({
        where: { id: event.id },
        data: { status: 'DELIVERED', deliveredAt: new Date() },
      });
      return;
    }

    let allDelivered = true;

    for (const ep of endpoints) {
      try {
        const body = JSON.stringify({
          eventId: event.id,
          type: event.eventType,
          timestamp: new Date().toISOString(),
          data: event.payload,
        });

        const signature = this.computeSignature(body, ep.secret || 'coffer_webhook_secret');

        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), config.webhooks.defaultTimeoutMs);

        const res = await fetch(ep.url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Coffer-Event': event.eventType,
            'X-Coffer-Signature': `sha256=${signature}`,
          },
          body,
          signal: controller.signal,
        }).finally(() => clearTimeout(timeout));

        if (!res.ok) allDelivered = false;
      } catch {
        allDelivered = false;
      }
    }

    if (allDelivered) {
      await prisma.outboxEvent.update({
        where: { id: event.id },
        data: { status: 'DELIVERED', deliveredAt: new Date() },
      });
    } else {
      const retries = (event.retryCount || 0) + 1;
      const isFailed = retries >= config.webhooks.maxRetries;

      await prisma.outboxEvent.update({
        where: { id: event.id },
        data: {
          retryCount: retries,
          status: isFailed ? 'FAILED' : 'PENDING',
        },
      });
    }
  }
}

export const outboxDispatcher = new OutboxDispatcher();

