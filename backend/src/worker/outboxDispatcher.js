/**
 * @file worker/outboxDispatcher.js
 * @description Outbox Event Dispatcher for institutional Webhooks.
 * Delivers events with HMAC-SHA256 signature verification and exponential backoff retry.
 */

import crypto from 'node:crypto';
import { webhookDeliveryWorker } from '../services/webhooks/webhookDeliveryWorker.js';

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
      await webhookDeliveryWorker.processOutbox();
    } catch (err) {
      if (process.env.NODE_ENV !== 'test') {
        console.error('[OUTBOX] Dispatch error:', err.message);
      }
    }
  }
}

export const outboxDispatcher = new OutboxDispatcher();
