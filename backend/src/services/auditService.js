/**
 * @file services/auditService.js
 * @description Immutable Hash-Chained Audit Trail with Automated Sensitive Field Redaction.
 */

import crypto from 'node:crypto';
import { prisma } from '../db.js';

const SENSITIVE_KEYS = new Set([
  'password',
  'passwordhash',
  'secret',
  'apisecret',
  'token',
  'accesstoken',
  'refreshtoken',
  'privatekey',
  'privatekeypem',
  'mfasecret',
  'authorization',
  'signature',
  'share',
  'keyshare',
]);

/**
 * Recursively redacts sensitive fields from metadata objects.
 */
export function redactSensitive(obj) {
  if (obj === null || obj === undefined) return obj;
  if (typeof obj !== 'object') return obj;

  if (Array.isArray(obj)) {
    return obj.map(redactSensitive);
  }

  const clean = {};
  for (const [key, value] of Object.entries(obj)) {
    if (SENSITIVE_KEYS.has(key.toLowerCase())) {
      clean[key] = '[REDACTED]';
    } else if (typeof value === 'object' && value !== null) {
      clean[key] = redactSensitive(value);
    } else {
      clean[key] = value;
    }
  }
  return clean;
}

export const auditService = {
  async recordEvent(params) {
    return this.record({
      ...params,
      details: params.details || params.metadata || {},
    });
  },

  /**
   * Records an audit event with cryptographic hash chaining and sensitive field redaction.
   */
  async record({
    tenantId,
    actorType = 'SYSTEM',
    actorId = 'system',
    action,
    resourceType,
    resourceId,
    details = {},
    metadata = {},
    ipAddress = null,
    correlationId = null,
    outcome = 'SUCCESS',
    reason = null,
  }) {
    const finalDetails = details && Object.keys(details).length > 0 ? details : metadata;
    if (!tenantId || !action || !resourceType || !resourceId) {
      console.warn('[AUDIT] Skipping audit record due to missing required fields');
      return null;
    }

    try {
      // Find latest event to compute next link in hash chain
      const lastEvent = await prisma.auditEvent.findFirst({
        where: { tenantId },
        orderBy: { createdAt: 'desc' },
        select: { currentHash: true },
      });

      const previousHash = lastEvent?.currentHash || '0000000000000000000000000000000000000000000000000000000000000000';
      const cleanDetails = redactSensitive(finalDetails);

      const payloadString = JSON.stringify({
        tenantId,
        actorType,
        actorId,
        action,
        resourceType,
        resourceId,
        details: cleanDetails,
        outcome,
        previousHash,
      });

      const currentHash = crypto.createHash('sha256').update(payloadString).digest('hex');

      return await prisma.auditEvent.create({
        data: {
          tenantId,
          actorType,
          actorId,
          action,
          resourceType,
          resourceId,
          details: cleanDetails,
          ipAddress,
          correlationId,
          outcome,
          reason,
          previousHash,
          currentHash,
        },
      });
    } catch (err) {
      console.error('[AUDIT] Failed to persist audit event:', err.message);
      return null;
    }
  },
};

