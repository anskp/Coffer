/**
 * @file modules/groups/groups.routes.js
 * @description Operator Groups and Membership Management APIs for COFFER.
 */

import express from 'express';
import { prisma } from '../../db.js';
import { requirePermission } from '../../middleware/rbac.js';
import { auditService } from '../../services/auditService.js';

export const groupsRouter = express.Router();

/**
 * GET /v1/groups
 * List operator groups with member counts
 */
groupsRouter.get(['/groups', '/v1/groups'], async (req, res, next) => {
  try {
    const tenantId = req.tenantId;
    const groups = await prisma.group.findMany({
      where: tenantId ? { tenantId } : {},
      include: {
        _count: {
          select: { memberships: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json(
      groups.map((g) => ({
        id: g.id,
        tenantId: g.tenantId,
        name: g.name,
        description: g.description,
        memberCount: g._count?.memberships || 0,
        createdAt: g.createdAt,
      }))
    );
  } catch (err) {
    next(err);
  }
});

/**
 * POST /v1/groups
 * Create a new operator group
 */
groupsRouter.post(['/groups', '/v1/groups'], requirePermission('roles:manage'), async (req, res, next) => {
  try {
    const { name, description } = req.body;

    if (!name) {
      return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Group name is required' });
    }

    const tenantId = req.tenantId || (await prisma.tenant.findFirst())?.id;

    const group = await prisma.group.create({
      data: {
        tenantId,
        name: name.trim(),
        description: description ? description.trim() : null,
      },
    });

    await auditService.recordEvent({
      actorType: req.authMethod === 'jwt' ? 'USER' : 'API_KEY',
      actorId: req.userId || req.apiKey || 'system',
      tenantId,
      action: 'group.create',
      resourceType: 'Group',
      resourceId: group.id,
      outcome: 'SUCCESS',
      correlationId: req.correlationId,
      metadata: { name: group.name },
    });

    res.status(201).json(group);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /v1/groups/:id
 * Retrieve group with member user details
 */
groupsRouter.get(['/groups/:id', '/v1/groups/:id'], async (req, res, next) => {
  try {
    const { id } = req.params;
    const group = await prisma.group.findUnique({
      where: { id },
      include: {
        memberships: {
          include: {
            user: {
              select: {
                id: true,
                email: true,
                name: true,
                role: true,
                status: true,
              },
            },
          },
        },
      },
    });

    if (!group) {
      return res.status(404).json({ code: 'RESOURCE_NOT_FOUND', message: 'Group not found' });
    }

    if (req.tenantId && group.tenantId !== req.tenantId) {
      return res.status(403).json({ code: 'TENANT_SCOPE_VIOLATION', message: 'Access denied' });
    }

    res.json({
      id: group.id,
      tenantId: group.tenantId,
      name: group.name,
      description: group.description,
      createdAt: group.createdAt,
      members: group.memberships.map((m) => ({
        id: m.id,
        userId: m.userId,
        email: m.user.email,
        name: m.user.name,
        role: m.user.role,
        status: m.user.status,
        isActive: m.user.status === 'ACTIVE',
        joinedAt: m.createdAt,
      })),
    });
  } catch (err) {
    next(err);
  }
});

/**
 * PATCH /v1/groups/:id
 * Update group
 */
groupsRouter.patch(['/groups/:id', '/v1/groups/:id'], requirePermission('roles:manage'), async (req, res, next) => {
  try {
    const { id } = req.params;
    const { name, description } = req.body;

    const group = await prisma.group.findUnique({ where: { id } });

    if (!group) {
      return res.status(404).json({ code: 'RESOURCE_NOT_FOUND', message: 'Group not found' });
    }

    if (req.tenantId && group.tenantId !== req.tenantId) {
      return res.status(403).json({ code: 'TENANT_SCOPE_VIOLATION', message: 'Access denied' });
    }

    const updated = await prisma.group.update({
      where: { id },
      data: {
        ...(name && { name: name.trim() }),
        ...(description !== undefined && { description: description?.trim() }),
      },
    });

    await auditService.recordEvent({
      actorType: req.authMethod === 'jwt' ? 'USER' : 'API_KEY',
      actorId: req.userId || req.apiKey || 'system',
      tenantId: group.tenantId,
      action: 'group.update',
      resourceType: 'Group',
      resourceId: id,
      outcome: 'SUCCESS',
      correlationId: req.correlationId,
      metadata: { previousName: group.name, newName: updated.name },
    });

    res.json(updated);
  } catch (err) {
    next(err);
  }
});

/**
 * DELETE /v1/groups/:id
 * Delete group
 */
groupsRouter.delete(['/groups/:id', '/v1/groups/:id'], requirePermission('roles:manage'), async (req, res, next) => {
  try {
    const { id } = req.params;
    const group = await prisma.group.findUnique({ where: { id } });

    if (!group) {
      return res.status(404).json({ code: 'RESOURCE_NOT_FOUND', message: 'Group not found' });
    }

    if (req.tenantId && group.tenantId !== req.tenantId) {
      return res.status(403).json({ code: 'TENANT_SCOPE_VIOLATION', message: 'Access denied' });
    }

    await prisma.$transaction([
      prisma.groupMembership.deleteMany({ where: { groupId: id } }),
      prisma.group.delete({ where: { id } }),
    ]);

    await auditService.recordEvent({
      actorType: req.authMethod === 'jwt' ? 'USER' : 'API_KEY',
      actorId: req.userId || req.apiKey || 'system',
      tenantId: group.tenantId,
      action: 'group.delete',
      resourceType: 'Group',
      resourceId: id,
      outcome: 'SUCCESS',
      correlationId: req.correlationId,
      metadata: { deletedGroupName: group.name },
    });

    res.json({ success: true, message: `Group '${group.name}' deleted` });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /v1/groups/:id/members
 * Add user to group
 */
groupsRouter.post(['/groups/:id/members', '/v1/groups/:id/members'], requirePermission('roles:manage'), async (req, res, next) => {
  try {
    const { id } = req.params;
    const { userId } = req.body;

    if (!userId) {
      return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'userId is required' });
    }

    const group = await prisma.group.findUnique({ where: { id } });

    if (!group) {
      return res.status(404).json({ code: 'RESOURCE_NOT_FOUND', message: 'Group not found' });
    }

    if (req.tenantId && group.tenantId !== req.tenantId) {
      return res.status(403).json({ code: 'TENANT_SCOPE_VIOLATION', message: 'Access denied' });
    }

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      return res.status(404).json({ code: 'RESOURCE_NOT_FOUND', message: 'User not found' });
    }

    const membership = await prisma.groupMembership.upsert({
      where: {
        groupId_userId: {
          groupId: id,
          userId,
        },
      },
      update: {},
      create: {
        groupId: id,
        userId,
      },
    });

    await auditService.recordEvent({
      actorType: req.authMethod === 'jwt' ? 'USER' : 'API_KEY',
      actorId: req.userId || req.apiKey || 'system',
      tenantId: group.tenantId,
      action: 'group.add_member',
      resourceType: 'GroupMembership',
      resourceId: membership.id,
      outcome: 'SUCCESS',
      correlationId: req.correlationId,
      metadata: { groupId: id, groupName: group.name, userId, userEmail: user.email },
    });

    res.status(201).json(membership);
  } catch (err) {
    next(err);
  }
});

/**
 * DELETE /v1/groups/:id/members/:userId
 * Remove user from group
 */
groupsRouter.delete(['/groups/:id/members/:userId', '/v1/groups/:id/members/:userId'], requirePermission('roles:manage'), async (req, res, next) => {
  try {
    const { id, userId } = req.params;

    const group = await prisma.group.findUnique({ where: { id } });

    if (!group) {
      return res.status(404).json({ code: 'RESOURCE_NOT_FOUND', message: 'Group not found' });
    }

    if (req.tenantId && group.tenantId !== req.tenantId) {
      return res.status(403).json({ code: 'TENANT_SCOPE_VIOLATION', message: 'Access denied' });
    }

    await prisma.groupMembership.deleteMany({
      where: {
        groupId: id,
        userId,
      },
    });

    await auditService.recordEvent({
      actorType: req.authMethod === 'jwt' ? 'USER' : 'API_KEY',
      actorId: req.userId || req.apiKey || 'system',
      tenantId: group.tenantId,
      action: 'group.remove_member',
      resourceType: 'GroupMembership',
      resourceId: `${id}:${userId}`,
      outcome: 'SUCCESS',
      correlationId: req.correlationId,
      metadata: { groupId: id, groupName: group.name, userId },
    });

    res.json({ success: true, message: 'User removed from group' });
  } catch (err) {
    next(err);
  }
});
