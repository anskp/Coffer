/**
 * @file fireblocksAuth.js
 * @description Validates Fireblocks Platform API Key and RS256/ES256 signed Bearer JWT.
 */

import crypto from 'node:crypto';
import * as jose from 'jose';

// In-memory nonce cache for dev; production uses Redis
const seenNonces = new Set();

export function fireblocksAuthMiddleware(prismaClient) {
  return async (req, res, next) => {
    // Exclude healthcheck & metrics
    if (req.path === '/health' || req.path === '/metrics') {
      return next();
    }

    const apiKey = req.headers['x-api-key'];
    const authHeader = req.headers['authorization'];

    // Development bypass option if explicit DEV_AUTH_BYPASS is configured
    if (process.env.DEV_AUTH_BYPASS === 'true' && !apiKey) {
      req.tenantId = 'ten_default';
      req.workspaceId = 'ws_default';
      req.apiPrincipal = { id: 'api_dev_user', name: 'Dev Bypass User', role: 'ADMIN' };
      return next();
    }

    if (!apiKey) {
      return res.status(401).json({
        message: 'Missing required X-API-Key header',
        code: 1001,
        subCode: 1,
      });
    }

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        message: 'Missing or malformed Authorization Bearer JWT',
        code: 1001,
        subCode: 2,
      });
    }

    const token = authHeader.substring(7);

    try {
      // 1. Resolve registered ApiPrincipal by apiKey
      let principal = null;
      if (prismaClient) {
        principal = await prismaClient.apiPrincipal.findUnique({
          where: { apiKey: String(apiKey) },
          include: { tenant: true },
        });
      }

      // If not in DB, allow dev fallback if configured
      if (!principal) {
        if (process.env.NODE_ENV === 'development') {
          req.tenantId = 'ten_dev';
          req.workspaceId = 'ws_dev';
          req.apiPrincipal = { id: 'api_dev', name: 'Dev Principal', role: 'ADMIN' };
          return next();
        }
        return res.status(401).json({
          message: 'Invalid or unknown API Key',
          code: 1002,
          subCode: 1,
        });
      }

      if (principal.status !== 'ACTIVE') {
        return res.status(403).json({
          message: 'API Key is revoked or suspended',
          code: 1003,
          subCode: 0,
        });
      }

      // 2. Decode & Verify JWT against principal's registered public key
      const publicKey = await jose.importSPKI(principal.publicKeyPem, 'RS256');
      const { payload } = await jose.jwtVerify(token, publicKey, {
        clockTolerance: 30, // 30s clock drift tolerance
      });

      // 3. Verify Nonce (Anti-replay)
      if (!payload.nonce) {
        return res.status(401).json({
          message: 'JWT missing required nonce claim',
          code: 1004,
          subCode: 1,
        });
      }

      const nonceKey = `${apiKey}:${payload.nonce}`;
      if (seenNonces.has(nonceKey)) {
        return res.status(401).json({
          message: 'Nonce has already been used (Replay Detected)',
          code: 1004,
          subCode: 2,
        });
      }
      seenNonces.add(nonceKey);
      setTimeout(() => seenNonces.delete(nonceKey), 120000); // 2 minute memory retention

      // 4. Verify Body Hash
      const rawBody = req.rawBody || JSON.stringify(req.body || '');
      const expectedBodyHash = crypto.createHash('sha256').update(rawBody).digest('hex');

      if (payload.bodyHash && payload.bodyHash !== expectedBodyHash) {
        return res.status(401).json({
          message: 'JWT bodyHash claim does not match request payload digest',
          code: 1005,
          subCode: 1,
        });
      }

      // Set tenant and actor context
      req.tenantId = principal.tenantId;
      req.workspaceId = principal.workspaceId;
      req.apiPrincipal = principal;

      next();
    } catch (err) {
      return res.status(401).json({
        message: `JWT verification failed: ${err.message}`,
        code: 1001,
        subCode: 3,
      });
    }
  };
}

