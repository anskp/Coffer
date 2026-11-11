/**
 * @file middleware/errorHandler.js
 * @description Standard Fireblocks API error envelope formatting.
 */

export function errorHandler(err, req, res, next) {
  const correlationId = req?.correlationId || 'unknown';
  const statusCode = err.status || err.statusCode || 500;
  const errorCode = err.code || statusCode;
  const message = err.message || 'Internal Server Error';

  if (statusCode >= 500 && process.env.NODE_ENV !== 'test') {
    console.error(`[ERROR] [${correlationId}]`, err);
  }

  res.status(statusCode).json({
    message,
    code: typeof errorCode === 'number' ? errorCode : statusCode,
    correlationId,
  });
}

