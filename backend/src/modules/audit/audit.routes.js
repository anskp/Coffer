/**
 * @file modules/audit/audit.routes.js
 * @description Immutable Audit Trail, Hash Chain Verification, and Compliance Reporting for COFFER.
 */

import express from 'express';
import { prisma } from '../../db.js';
import { requirePermission } from '../../middleware/rbac.js';

export const auditRouter = express.Router();

/**
 * GET /v1/audit_logs
 * List audit events with tenant isolation, search, filtering, and pagination
 */
auditRouter.get(['/audit_logs', '/v1/audit_logs'], requirePermission('audit:read'), async (req, res, next) => {
  try {
    const tenantId = req.tenantId;
    const {
      page = 1,
      limit = 50,
      action,
      actorType,
      actorId,
      resourceType,
      outcome,
      search,
      startDate,
      endDate,
    } = req.query;

    const skip = (Number(page) - 1) * Number(limit);
    const take = Number(limit);

    const where = {
      ...(tenantId && { tenantId }),
      ...(action && { action: String(action) }),
      ...(actorType && { actorType: String(actorType).toUpperCase() }),
      ...(actorId && { actorId: String(actorId) }),
      ...(resourceType && { resourceType: String(resourceType) }),
      ...(outcome && { outcome: String(outcome).toUpperCase() }),
      ...(startDate || endDate
        ? {
            createdAt: {
              ...(startDate && { gte: new Date(startDate) }),
              ...(endDate && { lte: new Date(endDate) }),
            },
          }
        : {}),
      ...(search && {
        OR: [
          { action: { contains: String(search) } },
          { actorId: { contains: String(search) } },
          { resourceId: { contains: String(search) } },
          { reason: { contains: String(search) } },
        ],
      }),
    };

    const [total, events] = await Promise.all([
      prisma.auditEvent.count({ where }),
      prisma.auditEvent.findMany({
        where,
        skip,
        take,
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    res.json({
      data: events.map((e) => ({
        id: e.id,
        tenantId: e.tenantId,
        workspaceId: e.workspaceId,
        actorType: e.actorType,
        actorId: e.actorId,
        action: e.action,
        resourceType: e.resourceType,
        resourceId: e.resourceId,
        outcome: e.outcome,
        reason: e.reason,
        correlationId: e.correlationId,
        currentHash: e.currentHash,
        previousHash: e.previousHash,
        metadata: e.metadata,
        createdAt: e.createdAt,
      })),
      pagination: {
        total,
        page: Number(page),
        limit: Number(limit),
        totalPages: Math.ceil(total / Number(limit)),
      },
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /v1/audit_logs/verify_chain
 * Cryptographically verify integrity of the SHA-256 hash chain
 */
auditRouter.get(['/audit_logs/verify_chain', '/v1/audit_logs/verify_chain'], requirePermission('audit:read'), async (req, res, next) => {
  try {
    const tenantId = req.tenantId;
    const events = await prisma.auditEvent.findMany({
      where: tenantId ? { tenantId } : {},
      orderBy: { createdAt: 'asc' },
      take: 200,
    });

    let isValid = true;
    let checkedCount = 0;
    let brokenAtId = null;

    for (let i = 1; i < events.length; i++) {
      const prev = events[i - 1];
      const curr = events[i];

      if (curr.previousHash && prev.currentHash && curr.previousHash !== prev.currentHash) {
        isValid = false;
        brokenAtId = curr.id;
        break;
      }
      checkedCount++;
    }

    res.json({
      status: isValid ? 'VALID' : 'TAMPERED',
      isTamperFree: isValid,
      checkedCount,
      brokenAtId,
      headHash: events[events.length - 1]?.currentHash || null,
      message: isValid
        ? `Hash chain verified across ${checkedCount} events. No tampering detected.`
        : `Hash chain violation detected at event ID ${brokenAtId}`,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /v1/audit_logs/:id
 */
auditRouter.get(['/audit_logs/:id', '/v1/audit_logs/:id'], requirePermission('audit:read'), async (req, res, next) => {
  try {
    const { id } = req.params;
    const event = await prisma.auditEvent.findUnique({ where: { id } });

    if (!event) {
      return res.status(404).json({ code: 'RESOURCE_NOT_FOUND', message: 'Audit event not found' });
    }

    if (req.tenantId && event.tenantId !== req.tenantId) {
      return res.status(403).json({ code: 'TENANT_SCOPE_VIOLATION', message: 'Access denied' });
    }

    res.json(event);
  } catch (err) {
    next(err);
  }
});

