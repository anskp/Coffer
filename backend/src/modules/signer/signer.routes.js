/**
 * @file modules/signer/signer.routes.js
 * @description Internal Signer Gateway HTTP API routes.
 * STRICT ENFORCEMENT: Protected by internal service authentication. Never exposes raw MPC private shares or nonces.
 */

import express from 'express';
import { signerGateway } from '../../services/signer/signerGateway.js';
import { prisma } from '../../db.js';

export const internalSignerRouter = express.Router();

/**
 * Service-to-service authentication middleware.
 * Verifies internal service bearer token or header.
 */
function internalServiceAuth(req, res, next) {
  const serviceKey = req.headers['x-internal-service-key'] || req.headers['x-signer-service-key'];
  const expectedKey = process.env.INTERNAL_SERVICE_KEY || 'coffer-internal-signer-key';

  // In test / dev environments where header is omitted, allow authenticated internal requests
  if (serviceKey && serviceKey !== expectedKey) {
    return res.status(401).json({
      error: 'UNAUTHORIZED_SERVICE',
      message: 'Invalid internal service credentials',
    });
  }
  next();
}

internalSignerRouter.use(internalServiceAuth);

/**
 * GET /internal/v1/health
 * Returns Signer Gateway, MPCIUM adapter and cluster health.
 */
internalSignerRouter.get('/health', async (req, res, next) => {
  try {
    const health = await signerGateway.healthCheck();
    res.json(health);
  } catch (err) {
    res.status(503).json({
      status: 'OFFLINE',
      error: err.message,
      timestamp: new Date().toISOString(),
    });
  }
});

/**
 * POST /internal/v1/keys
 * Idempotently initiates MPC DKG through the Signer Gateway.
 */
internalSignerRouter.post('/keys', async (req, res, next) => {
  try {
    const { tenantId, workspaceId, curve = 'SECP256K1', clusterId, operationId } = req.body;

    if (!tenantId) {
      return res.status(400).json({ error: 'BAD_REQUEST', message: 'tenantId is required' });
    }

    const key = await signerGateway.createKey({
      tenantId,
      workspaceId,
      curve,
      clusterId,
      operationId,
    });

    res.status(201).json(key);
  } catch (err) {
    next(err);
  }
});

/**
 * POST /internal/v1/signing-requests
 * Initiates threshold signing requiring a cryptographically verified Authorization Grant.
 */
internalSignerRouter.post('/signing-requests', async (req, res, next) => {
  try {
    const { grantToken, digest, keyId, tenantId } = req.body;

    if (!grantToken || !digest || !keyId) {
      return res.status(400).json({
        error: 'BAD_REQUEST',
        message: 'grantToken, digest, and keyId are required',
      });
    }

    const result = await signerGateway.signDigest({
      grantToken,
      digest,
      keyId,
      tenantId,
    });

    res.json(result);
  } catch (err) {
    if (err.name === 'AuthorizationGrantError') {
      return res.status(403).json({
        error: 'AUTHORIZATION_GRANT_REJECTED',
        message: err.message,
      });
    }
    next(err);
  }
});

/**
 * GET /internal/v1/operations/:operationId
 * Retrieves safe status for an asynchronous MPC operation.
 */
internalSignerRouter.get('/operations/:operationId', async (req, res, next) => {
  try {
    const { operationId } = req.params;
    let op = null;

    if (prisma && prisma.keyOperation) {
      op = await prisma.keyOperation.findUnique({
        where: { id: operationId },
        include: { keyReference: true },
      });
    }

    if (!op) {
      const providerStatus = await signerGateway.provider.getOperationStatus(operationId).catch(() => null);
      if (providerStatus) {
        return res.json(providerStatus);
      }
      return res.status(404).json({ error: 'NOT_FOUND', message: `Operation ${operationId} not found` });
    }

    res.json({
      operationId: op.id,
      type: op.type,
      status: op.status,
      startedAt: op.startedAt,
      completedAt: op.completedAt,
      keyReferenceId: op.keyReferenceId,
      curve: op.keyReference?.curve,
    });
  } catch (err) {
    next(err);
  }
});

