/**
 * @file modules/workspaces/workspaces.routes.js
 * @description Tenant and Workspace Management APIs for COFFER.
 */

import express from 'express';
import { prisma } from '../../db.js';
import { requirePermission } from '../../middleware/rbac.js';
import { auditService } from '../../services/auditService.js';

export const workspacesRouter = express.Router();

/**
 * GET /v1/workspaces
 * List workspaces accessible in current tenant context
 */
workspacesRouter.get(['/workspaces', '/v1/workspaces'], async (req, res, next) => {
  try {
    const tenantId = req.tenantId;
    const workspaces = await prisma.workspace.findMany({
      where: tenantId ? { tenantId } : {},
      include: {
        _count: {
          select: {
            memberships: true,
            vaultAccounts: true,
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    res.json(
      workspaces.map((w) => ({
        id: w.id,
        tenantId: w.tenantId,
        name: w.name,
        status: w.status,
        memberCount: w._count?.memberships || 0,
        vaultCount: w._count?.vaultAccounts || 0,
        createdAt: w.createdAt,
        updatedAt: w.updatedAt,
      }))
    );
  } catch (err) {
    next(err);
  }
});

/**
 * GET /v1/workspaces/:id
 * Retrieve workspace by ID with strict tenant boundary check
 */
workspacesRouter.get(['/workspaces/:id', '/v1/workspaces/:id'], async (req, res, next) => {
  try {
    const { id } = req.params;
    const workspace = await prisma.workspace.findUnique({
      where: { id },
      include: {
        tenant: true,
        settings: true,
        _count: {
          select: {
            memberships: true,
            vaultAccounts: true,
          },
        },
      },
    });

    if (!workspace) {
      return res.status(404).json({
        code: 'RESOURCE_NOT_FOUND',
        message: `Workspace '${id}' not found`,
      });
    }

    if (req.tenantId && workspace.tenantId !== req.tenantId) {
      return res.status(403).json({
        code: 'TENANT_SCOPE_VIOLATION',
        message: 'Access denied: Workspace belongs to another tenant',
      });
    }

    res.json({
      id: workspace.id,
      tenantId: workspace.tenantId,
      name: workspace.name,
      status: workspace.status,
      tenantName: workspace.tenant?.name,
      settings: workspace.settings,
      memberCount: workspace._count?.memberships || 0,
      vaultCount: workspace._count?.vaultAccounts || 0,
      createdAt: workspace.createdAt,
      updatedAt: workspace.updatedAt,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * PATCH /v1/workspaces/:id
 * Update workspace metadata
 */
workspacesRouter.patch(['/workspaces/:id', '/v1/workspaces/:id'], requirePermission('workspace:manage'), async (req, res, next) => {
  try {
    const { id } = req.params;
    const { name, status } = req.body;

    const existing = await prisma.workspace.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ code: 'RESOURCE_NOT_FOUND', message: 'Workspace not found' });
    }

    if (req.tenantId && existing.tenantId !== req.tenantId) {
      return res.status(403).json({ code: 'TENANT_SCOPE_VIOLATION', message: 'Access denied' });
    }

    const updated = await prisma.workspace.update({
      where: { id },
      data: {
        ...(name && { name: name.trim() }),
        ...(status && { status }),
      },
    });

    await auditService.recordEvent({
      actorType: req.authMethod === 'jwt' ? 'USER' : 'API_KEY',
      actorId: req.userId || req.apiKey || 'system',
      tenantId: existing.tenantId,
      workspaceId: id,
      action: 'workspace.update',
      resourceType: 'Workspace',
      resourceId: id,
      outcome: 'SUCCESS',
      correlationId: req.correlationId,
      metadata: { previousName: existing.name, newName: updated.name },
    });

    res.json(updated);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /v1/workspaces/:id/settings
 */
workspacesRouter.get(['/workspaces/:id/settings', '/v1/workspaces/:id/settings'], async (req, res, next) => {
  try {
    const { id } = req.params;
    const workspace = await prisma.workspace.findUnique({
      where: { id },
      include: { settings: true },
    });

    if (!workspace) {
      return res.status(404).json({ code: 'RESOURCE_NOT_FOUND', message: 'Workspace not found' });
    }
    if (req.tenantId && workspace.tenantId !== req.tenantId) {
      return res.status(403).json({ code: 'TENANT_SCOPE_VIOLATION', message: 'Access denied' });
    }

    // Convert array of settings to key-value map
    const settingsMap = {};
    for (const s of workspace.settings || []) {
      settingsMap[s.key] = s.valueJson;
    }

    res.json(settingsMap);
  } catch (err) {
    next(err);
  }
});

/**
 * PATCH /v1/workspaces/:id/settings
 */
workspacesRouter.patch(['/workspaces/:id/settings', '/v1/workspaces/:id/settings'], requirePermission('workspace:manage'), async (req, res, next) => {
  try {
    const { id } = req.params;
    const settingsUpdates = req.body || {};

    const workspace = await prisma.workspace.findUnique({ where: { id } });
    if (!workspace) {
      return res.status(404).json({ code: 'RESOURCE_NOT_FOUND', message: 'Workspace not found' });
    }
    if (req.tenantId && workspace.tenantId !== req.tenantId) {
      return res.status(403).json({ code: 'TENANT_SCOPE_VIOLATION', message: 'Access denied' });
    }

    for (const [key, val] of Object.entries(settingsUpdates)) {
      const existingSetting = await prisma.workspaceSetting.findFirst({
        where: { workspaceId: id, key },
      });

      if (existingSetting) {
        await prisma.workspaceSetting.update({
          where: { id: existingSetting.id },
          data: { valueJson: val },
        });
      } else {
        await prisma.workspaceSetting.create({
          data: {
            tenantId: workspace.tenantId,
            workspaceId: id,
            key,
            valueJson: val,
          },
        });
      }
    }

    await auditService.recordEvent({
      actorType: req.authMethod === 'jwt' ? 'USER' : 'API_KEY',
      actorId: req.userId || req.apiKey || 'system',
      tenantId: workspace.tenantId,
      workspaceId: id,
      action: 'workspace.settings_update',
      resourceType: 'WorkspaceSetting',
      resourceId: id,
      outcome: 'SUCCESS',
      correlationId: req.correlationId,
      metadata: settingsUpdates,
    });

    res.json({ success: true, settings: settingsUpdates });
  } catch (err) {
    next(err);
  }
});
