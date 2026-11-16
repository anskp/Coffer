/**
 * @file middleware/developerAuth.js
 * @description Authentication & Scope Authorization Middleware for COFFER Developer Platform.
 * Supports Bearer coff_live_... / coff_test_... tokens and X-API-Key headers.
 */

import { developerService } from '../services/developer/developerService.js';

export async function developerAuthMiddleware(req, res, next) {
  const authHeader = req.headers.authorization;
  const apiKeyHeader = req.headers['x-api-key'];

  let rawToken = null;
  if (authHeader && authHeader.startsWith('Bearer coff_')) {
    rawToken = authHeader.substring(7).trim();
  } else if (apiKeyHeader && apiKeyHeader.startsWith('coff_')) {
    rawToken = apiKeyHeader.trim();
  }

  // If request is not using a COFFER Developer API key, pass through to existing auth middlewares
  if (!rawToken) {
    return next();
  }

  const startTime = Date.now();

  try {
    const auth = await developerService.authenticateApiKey(rawToken);
    if (!auth.valid) {
      return res.status(401).json({
        error: 'UNAUTHORIZED',
        message: auth.error || 'Invalid API key',
      });
    }

    // Attach developer context to request
    req.isDeveloperAuth = true;
    req.developerApp = auth.application;
    req.developerApiKeyId = auth.apiKeyId;
    req.developerScopes = auth.scopes;
    req.tenantId = auth.tenantId;
    req.environment = auth.environment;

    // Track response metrics on completion
    res.on('finish', () => {
      const durationMs = Date.now() - startTime;
      developerService.recordEventLog({
        applicationId: auth.application.id,
        apiKeyId: auth.apiKeyId,
        endpoint: req.originalUrl || req.path,
        method: req.method,
        statusCode: res.statusCode,
        durationMs,
        ipAddress: req.ip,
      }).catch(() => {});
    });

    next();
  } catch (err) {
    return res.status(500).json({
      error: 'INTERNAL_ERROR',
      message: 'Failed to authenticate API key',
    });
  }
}

/**
 * Middleware factory enforcing granular permission scopes on sensitive endpoints.
 * @param {string} requiredScope - e.g. 'wallets:read', 'transfers:create'
 */
export function requireScope(requiredScope) {
  return (req, res, next) => {
    // If not using developer API key (e.g. console admin session), pass through
    if (!req.isDeveloperAuth) {
      return next();
    }

    const scopes = req.developerScopes || [];
    if (!scopes.includes(requiredScope)) {
      return res.status(403).json({
        error: 'INSUFFICIENT_SCOPE',
        message: `API key lacks required permission scope: ${requiredScope}`,
        requiredScope,
        assignedScopes: scopes,
      });
    }

    next();
  };
}

