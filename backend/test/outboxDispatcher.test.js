/**
 * @file test/outboxDispatcher.test.js
 * @description Unit tests for Webhook HMAC-SHA256 signature calculation and delivery.
 */

import { test, describe } from 'node:test';
import assert from 'node:assert';
import { outboxDispatcher } from '../src/worker/outboxDispatcher.js';

describe('Outbox Webhook Dispatcher', () => {
  test('computes deterministic HMAC-SHA256 signature for webhook payloads', () => {
    const payload = JSON.stringify({
      eventType: 'TRANSACTION_STATUS_UPDATED',
      txId: 'tx-123',
      status: 'CONFIRMED',
    });
    const secret = 'institutional_secret_key_99';

    const sig1 = outboxDispatcher.computeSignature(payload, secret);
    const sig2 = outboxDispatcher.computeSignature(payload, secret);

    assert.strictEqual(sig1, sig2);
    assert.strictEqual(sig1.length, 64, 'HMAC-SHA256 hex length should be 64');
  });
});

