/**
 * @file errorHandler.js
 * @description Translates internal application errors into Fireblocks-compatible error payloads.
 */

export function errorHandlerMiddleware(err, req, res, next) {
  const correlationId = req.correlationId || 'unknown';
  const statusCode = err.statusCode || err.status || 500;

  // Standard Fireblocks Error Schema
  const errorEnvelope = {
    message: err.message || 'An unexpected internal error occurred',
    code: err.fireblocksCode || 1000,
    subCode: err.fireblocksSubCode || 0,
    correlationId: correlationId,
  };

  if (process.env.NODE_ENV === 'development' && statusCode === 500) {
    errorEnvelope.stack = err.stack;
  }

  // Prevent logging of sensitive information
  console.error(`[ERROR] [${correlationId}] ${req.method} ${req.originalUrl}:`, err.message);

  res.status(statusCode).json(errorEnvelope);
}

