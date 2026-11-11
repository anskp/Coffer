/**
 * @file middleware/correlation.js
 * @description Request correlation ID and execution telemetry.
 */

import crypto from 'node:crypto';

export function correlationMiddleware(req, res, next) {
  const correlationId = req.header('X-Request-ID') || req.header('X-Correlation-ID') || crypto.randomUUID();
  req.correlationId = correlationId;
  res.setHeader('X-Request-ID', correlationId);

  const startTime = Date.now();
  res.on('finish', () => {
    const elapsed = Date.now() - startTime;
    if (process.env.NODE_ENV !== 'test') {
      console.log(`[REQ] ${req.method} ${req.originalUrl} -> ${res.statusCode} (${elapsed}ms) [${correlationId}]`);
    }
  });

  next();
}

