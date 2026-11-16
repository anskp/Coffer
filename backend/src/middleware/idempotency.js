/**
 * @file middleware/idempotency.js
 * @description MySQL-backed Idempotency filter preventing duplicate transaction submissions.
 */

import crypto from 'node:crypto';
import { prisma } from '../db.js';

export function idempotencyMiddleware() {
  return async (req, res, next) => {
    const key = req.header('Idempotency-Key') || req.header('X-Idempotency-Key');

    // Only apply to mutating requests with an idempotency key
    if (!key || !['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
      return next();
    }

    const tenantId = req.tenantId;
    if (!tenantId) {
      return next();
    }

    try {
      const requestHash = crypto
        .createHash('sha256')
        .update(req.originalUrl + JSON.stringify(req.body || {}))
        .digest('hex');

      const existing = await prisma.idempotencyRecord.findUnique({
        where: {
          tenantId_idempotencyKey: {
            tenantId,
            idempotencyKey: key,
          },
        },
      });

      if (existing) {
        // Same key with different request payload -> CONFLICT
        if (existing.requestHash && existing.requestHash !== requestHash) {
          return res.status(409).json({
            code: 'IDEMPOTENCY_CONFLICT',
            message: 'Idempotency key has already been used with a different request payload',
          });
        }

        // Same key with identical payload -> return cached response
        if (existing.responseJson) {
          res.setHeader('X-Cache-Lookup', 'HIT-IDEMPOTENT');
          return res.status(existing.statusCode || 200).json(existing.responseJson);
        }
      }

      // Intercept response to persist completed payload before returning to caller
      const originalJson = res.json.bind(res);
      res.json = async function (body) {
        try {
          const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours TTL
          await prisma.idempotencyRecord.upsert({
            where: {
              tenantId_idempotencyKey: {
                tenantId,
                idempotencyKey: key,
              },
            },
            update: {
              statusCode: res.statusCode,
              responseJson: body,
              expiresAt,
            },
            create: {
              tenantId,
              idempotencyKey: key,
              requestHash,
              statusCode: res.statusCode,
              responseJson: body,
              expiresAt,
            },
          });
        } catch (err) {
          console.error('[IDEMPOTENCY] Failed to save completed response:', err.message);
        }

        return originalJson(body);
      };

      next();
    } catch (err) {
      console.error('[IDEMPOTENCY] Error in middleware:', err);
      next();
    }
  };
}
