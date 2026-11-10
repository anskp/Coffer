/**
 * @file idempotency.js
 * @description Guarantees at-most-once execution for requests bearing Idempotency-Key headers.
 */

import crypto from 'node:crypto';

export function idempotencyMiddleware(prismaClient) {
  return async (req, res, next) => {
    // Only applies to state-mutating methods
    if (req.method !== 'POST' && req.method !== 'PUT') {
      return next();
    }

    const idempotencyKey = req.headers['idempotency-key'];
    if (!idempotencyKey) {
      return next();
    }

    const tenantId = req.tenantId || 'ten_default';
    const requestHash = crypto
      .createHash('sha256')
      .update(`${req.originalUrl}:${JSON.stringify(req.body || {})}`)
      .digest('hex');

    req.idempotencyKey = idempotencyKey;

    try {
      if (prismaClient) {
        const existing = await prismaClient.idempotencyRecord.findUnique({
          where: {
            tenantId_idempotencyKey: {
              tenantId,
              idempotencyKey: String(idempotencyKey),
            },
          },
        });

        if (existing) {
          // Verify same request payload
          if (existing.requestHash !== requestHash) {
            return res.status(409).json({
              message: 'Idempotency key reused with different request payload',
              code: 1006,
              subCode: 1,
            });
          }

          // Return cached response
          res.setHeader('X-Cache-Lookup', 'IDEMPOTENT_HIT');
          return res.status(existing.statusCode).json(existing.responseJson);
        }
      }

      // Intercept response to store on success
      const originalJson = res.json.bind(res);
      res.json = (body) => {
        if (res.statusCode >= 200 && res.statusCode < 300 && prismaClient) {
          prismaClient.idempotencyRecord
            .create({
              data: {
                tenantId,
                idempotencyKey: String(idempotencyKey),
                requestHash,
                statusCode: res.statusCode,
                responseJson: body,
                expiresAt: new Date(Date.now() + 86400000), // 24 hour retention
              },
            })
            .catch((err) => {
              console.error('[IDEMPOTENCY] Failed to save record:', err.message);
            });
        }
        return originalJson(body);
      };

      next();
    } catch (err) {
      next(err);
    }
  };
}

