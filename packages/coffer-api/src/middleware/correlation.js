/**
 * @file correlation.js
 * @description Injects and tracks unique correlation IDs across all request lifecycles.
 */

import crypto from 'node:crypto';

export function correlationMiddleware(req, res, next) {
  const correlationId = req.headers['x-correlation-id'] || `req_${crypto.randomUUID()}`;
  req.correlationId = correlationId;
  res.setHeader('X-Correlation-ID', correlationId);
  next();
}

