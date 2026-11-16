/**
 * @file modules/mpc/mpc.routes.js
 * @description MPC Cluster, Participant Management, and Key Reference Lifecycle Routes.
 * Privileged endpoints for security administrators and infrastructure monitoring.
 */

import express from 'express';
import { prisma } from '../../db.js';
import { signerGateway } from '../../services/signer/signerGateway.js';
import { mpciumCapabilityVerifier } from '../../services/signer/mpciumCapabilityVerifier.js';

export const mpcRouter = express.Router();

/**
 * GET /v1/mpc/cluster
 * Returns cluster configuration, status, quorum and health telemetry.
 */
mpcRouter.get(['/mpc/cluster', '/v1/mpc/cluster'], async (req, res, next) => {
  try {
    const health = await signerGateway.healthCheck();

    let cluster = null;
    if (prisma && prisma.mpcCluster) {
      cluster = await prisma.mpcCluster.findFirst({
        include: { participants: true },
      });
    }

    res.json({
      clusterId: cluster?.clusterId || health.clusterId || 'cluster-prod-01',
      name: cluster?.name || 'Production MPC Cluster 01',
      provider: cluster?.provider || health.provider || 'mpcium',
      status: health.status || cluster?.status || 'ONLINE',
      nodesCount: cluster?.nodesCount || 3,
      threshold: cluster?.threshold || 2,
      quorum: health.quorum || '2-of-3',
      healthDetails: health.details || null,
      participants: (cluster?.participants || health.participants || []).map((p) => ({
        id: p.id || p.nodeId,
        nodeId: p.nodeId,
        endpoint: p.endpoint,
        status: p.status,
        lastSeenAt: p.lastSeenAt,
      })),
      timestamp: health.timestamp || new Date().toISOString(),
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /v1/mpc/participants
 * List all registered MPC participant nodes and their health states.
 */
mpcRouter.get(['/mpc/participants', '/v1/mpc/participants'], async (req, res, next) => {
  try {
    let participants = [];
    if (prisma && prisma.mpcParticipant) {
      participants = await prisma.mpcParticipant.findMany({
        orderBy: { nodeId: 'asc' },
      });
    }

    if (participants.length === 0) {
      // Fallback default topology for 2-of-3 cluster
      participants = [
        { nodeId: 'node0', endpoint: 'http://localhost:8001', status: 'ONLINE', lastSeenAt: new Date() },
        { nodeId: 'node1', endpoint: 'http://localhost:8002', status: 'ONLINE', lastSeenAt: new Date() },
        { nodeId: 'node2', endpoint: 'http://localhost:8003', status: 'ONLINE', lastSeenAt: new Date() },
      ];
    }

    res.json(participants);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /v1/mpc/keys
 * List active non-secret key references and lifecycle statuses.
 */
mpcRouter.get(['/mpc/keys', '/v1/mpc/keys'], async (req, res, next) => {
  try {
    const keys = await prisma.keyReference.findMany({
      include: {
        wallets: {
          select: {
            id: true,
            assetId: true,
            chainKey: true,
            vaultAccountId: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    res.json(keys.map((k) => ({
      id: k.id,
      mpcKeyId: k.mpcKeyId,
      publicKey: k.publicKey,
      curve: k.curve,
      threshold: k.threshold,
      totalShares: k.totalShares,
      clusterId: k.clusterId,
      status: k.status,
      createdAt: k.createdAt,
      walletsCount: k.wallets.length,
      wallets: k.wallets,
    })));
  } catch (err) {
    next(err);
  }
});

/**
 * POST /v1/mpc/keys/:id/retire
 * Retires a key reference with reason. Prevents future signing requests.
 */
mpcRouter.post(['/mpc/keys/:id/retire', '/v1/mpc/keys/:id/retire'], async (req, res, next) => {
  try {
    const { id } = req.params;
    const { reason = 'Administrative retirement' } = req.body;

    const key = await prisma.keyReference.update({
      where: { id },
      data: { status: 'RETIRED' },
    });

    res.json({
      success: true,
      id: key.id,
      status: key.status,
      reason,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /v1/mpc/keys/:id/disable
 * Disables a key temporarily from signing.
 */
mpcRouter.post(['/mpc/keys/:id/disable', '/v1/mpc/keys/:id/disable'], async (req, res, next) => {
  try {
    const { id } = req.params;
    const key = await prisma.keyReference.update({
      where: { id },
      data: { status: 'DISABLED' },
    });

    res.json({
      success: true,
      id: key.id,
      status: key.status,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /v1/mpc/operations
 * Audit history of MPC operations (DKG, Signing, Migration).
 */
mpcRouter.get(['/mpc/operations', '/v1/mpc/operations'], async (req, res, next) => {
  try {
    const ops = await prisma.keyOperation.findMany({
      include: {
        keyReference: {
          select: {
            curve: true,
            status: true,
            clusterId: true,
          },
        },
      },
      orderBy: { startedAt: 'desc' },
      take: 50,
    });

    res.json(ops.map((o) => ({
      id: o.id,
      keyReferenceId: o.keyReferenceId,
      type: o.type,
      status: o.status,
      curve: o.keyReference?.curve,
      participatingNodes: o.participatingNodes,
      startedAt: o.startedAt,
      completedAt: o.completedAt,
      errorMessage: o.errorMessage,
    })));
  } catch (err) {
    next(err);
  }
});

/**
 * GET /v1/mpc/capabilities
 * Matrix of cryptographic capability verifications across all networks and curves.
 */
mpcRouter.get(['/mpc/capabilities', '/v1/mpc/capabilities'], async (req, res, next) => {
  try {
    const report = await mpciumCapabilityVerifier.getCapabilityReport();
    res.json(report);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /v1/mpc/capabilities/report
 * Detailed verification report including pinned commit SHA and verification timestamps.
 */
mpcRouter.get(['/mpc/capabilities/report', '/v1/mpc/capabilities/report'], async (req, res, next) => {
  try {
    const report = await mpciumCapabilityVerifier.getCapabilityReport();
    res.json(report);
  } catch (err) {
    next(err);
  }
});

/**
 * POST /v1/mpc/capabilities/seed
 * Privileged operation: seeds or re-verifies default network capability matrix.
 */
mpcRouter.post(['/mpc/capabilities/seed', '/v1/mpc/capabilities/seed'], async (req, res, next) => {
  try {
    const seeded = await mpciumCapabilityVerifier.seedCapabilities();
    res.json({ success: true, count: seeded.length, capabilities: seeded });
  } catch (err) {
    next(err);
  }
});

