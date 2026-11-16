/**
 * @file modules/users/users.routes.js
 * @description User lifecycle management, invitations, roles, and status controls for COFFER.
 */

import express from 'express';
import { prisma } from '../../db.js';
import { passwordService } from '../../services/passwordService.js';
import { auditService } from '../../services/auditService.js';
import { requirePermission } from '../../middleware/rbac.js';

export const usersRouter = express.Router();

/**
 * GET /v1/users/crm
 * Unified Fireblocks-compatible Users CRM endpoint (merges console operators and machine API users)
 */
usersRouter.get(['/users/crm', '/v1/users/crm'], async (req, res, next) => {
  try {
    const tenantId = req.tenantId;

    const [users, principals] = await Promise.all([
      prisma.user.findMany({
        where: tenantId ? { tenantId } : {},
        include: {
          groupMemberships: { include: { group: true } },
          memberships: { include: { workspace: true } },
        },
        orderBy: { createdAt: 'asc' },
      }),
      prisma.apiPrincipal.findMany({
        where: tenantId ? { tenantId } : {},
        include: {
          ipEntries: true,
          credentials: true,
        },
        orderBy: { createdAt: 'asc' },
      }),
    ]);

    const formatRole = (role) => {
      switch ((role || '').toUpperCase()) {
        case 'OWNER': return 'Owner';
        case 'ADMIN': return 'Non-signing Admin';
        case 'SECURITY_ADMIN': return 'Security Admin';
        case 'POLICY_ADMIN': return 'Policy Admin';
        case 'OPERATOR': return 'Editor';
        case 'AUDITOR': return 'Auditor';
        case 'VIEWER': return 'Viewer';
        default: return role || 'Editor';
      }
    };

    const humanRows = users.map((u) => {
      const groups = u.groupMemberships?.length > 0
        ? u.groupMemberships.map((gm) => gm.group.name).join(', ')
        : 'All Users';

      return {
        id: u.id,
        name: u.name || u.email.split('@')[0],
        email: u.email,
        type: 'CONSOLE',
        role: formatRole(u.role),
        rawRole: u.role,
        groups,
        status: u.status === 'ACTIVE' ? 'Active' : u.status === 'DEACTIVATED' ? 'Rejected' : 'Pending',
        rawStatus: u.status,
        createdAt: u.createdAt,
      };
    });

    const apiRows = principals.map((p) => {
      const activeCred = p.credentials?.find((c) => c.status === 'ACTIVE');
      return {
        id: p.id,
        name: `API user: ${p.name}`,
        email: '',
        type: 'API',
        role: formatRole(p.role),
        rawRole: p.role,
        groups: p.status === 'ACTIVE' && activeCred ? 'All Users' : 'No groups',
        status: p.status === 'ACTIVE' && activeCred ? 'Active' : 'Rejected',
        rawStatus: p.status,
        apiKey: p.apiKey,
        allowedIps: p.ipEntries?.map((e) => e.ipOrCidr) || [],
        createdAt: p.createdAt,
        lastUsedAt: activeCred?.lastUsedAt || null,
      };
    });

    res.json({
      data: [...humanRows, ...apiRows],
      total: humanRows.length + apiRows.length,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /v1/users
 * List users with tenant isolation, status filters, and pagination
 */
usersRouter.get(['/users', '/v1/users'], async (req, res, next) => {
  try {
    const tenantId = req.tenantId;
    const { role, status, search, page = 1, limit = 50 } = req.query;

    const skip = (Number(page) - 1) * Number(limit);
    const take = Number(limit);

    const where = {
      ...(tenantId && { tenantId }),
      ...(role && { role: String(role).toUpperCase() }),
      ...(status && { status: String(status).toUpperCase() }),
      ...(search && {
        OR: [
          { email: { contains: String(search) } },
          { name: { contains: String(search) } },
        ],
      }),
    };

    const [total, users] = await Promise.all([
      prisma.user.count({ where }),
      prisma.user.findMany({
        where,
        skip,
        take,
        orderBy: { createdAt: 'desc' },
        include: {
          memberships: {
            include: { workspace: true },
          },
        },
      }),
    ]);

    res.json({
      data: users.map((u) => ({
        id: u.id,
        email: u.email,
        name: u.name || u.email.split('@')[0],
        role: u.role,
        status: u.status,
        isActive: u.status === 'ACTIVE',
        tenantId: u.tenantId,
        createdAt: u.createdAt,
        workspaces: u.memberships.map((m) => ({
          workspaceId: m.workspaceId,
          workspaceName: m.workspace?.name,
          role: m.role,
        })),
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
 * POST /v1/users
 * Invite or create a new human user with scrypt hashed password
 */
usersRouter.post(['/users', '/v1/users'], requirePermission('users:manage'), async (req, res, next) => {
  try {
    const { email, name, password, role = 'OPERATOR', workspaceId } = req.body;

    if (!email) {
      return res.status(400).json({
        code: 'VALIDATION_ERROR',
        message: 'Email is required',
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const tenantId = req.tenantId || (await prisma.tenant.findFirst())?.id;

    // Check duplicate email
    const existing = await prisma.user.findFirst({
      where: { email: normalizedEmail, tenantId },
    });
    if (existing) {
      return res.status(409).json({
        code: 'CONFLICT',
        message: `User with email '${normalizedEmail}' already exists in this organization`,
      });
    }

    // Hash initial password or secure random temporary password
    const plainPassword = password || `Temp_${Math.random().toString(36).substring(2, 12)}!9`;
    const passwordHash = await passwordService.hashPassword(plainPassword);

    // Resolve target workspace
    let targetWorkspaceId = workspaceId;
    if (!targetWorkspaceId) {
      const defaultWs = await prisma.workspace.findFirst({ where: { tenantId } });
      targetWorkspaceId = defaultWs?.id;
    }

    // Create user and initial workspace membership in a transaction
    const newUser = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          tenantId,
          email: normalizedEmail,
          name: name || normalizedEmail.split('@')[0],
          role: role.toUpperCase(),
          passwordHash,
          status: 'ACTIVE',
        },
      });

      if (targetWorkspaceId) {
        await tx.workspaceMembership.create({
          data: {
            workspaceId: targetWorkspaceId,
            userId: user.id,
            role: role.toUpperCase(),
          },
        });
      }

      return user;
    });

    await auditService.recordEvent({
      actorType: req.authMethod === 'jwt' ? 'USER' : 'API_KEY',
      actorId: req.userId || req.apiKey || 'system',
      tenantId,
      workspaceId: targetWorkspaceId,
      action: 'user.create',
      resourceType: 'User',
      resourceId: newUser.id,
      outcome: 'SUCCESS',
      correlationId: req.correlationId,
      metadata: { email: normalizedEmail, role: newUser.role },
    });

    res.status(201).json({
      id: newUser.id,
      email: newUser.email,
      name: newUser.name,
      role: newUser.role,
      status: newUser.status,
      isActive: true,
      tenantId: newUser.tenantId,
      createdAt: newUser.createdAt,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /v1/users/:userId
 * Get user by ID with strict tenant boundary check
 */
usersRouter.get(['/users/:userId', '/v1/users/:userId'], async (req, res, next) => {
  try {
    const { userId } = req.params;
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        memberships: {
          include: { workspace: true },
        },
      },
    });

    if (!user) {
      return res.status(404).json({
        code: 'RESOURCE_NOT_FOUND',
        message: 'User not found',
      });
    }

    if (req.tenantId && user.tenantId !== req.tenantId) {
      return res.status(403).json({
        code: 'TENANT_SCOPE_VIOLATION',
        message: 'Access denied: User belongs to another organization',
      });
    }

    res.json({
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      status: user.status,
      isActive: user.status === 'ACTIVE',
      tenantId: user.tenantId,
      createdAt: user.createdAt,
      workspaces: user.memberships.map((m) => ({
        workspaceId: m.workspaceId,
        workspaceName: m.workspace?.name,
        role: m.role,
      })),
    });
  } catch (err) {
    next(err);
  }
});

/**
 * PATCH /v1/users/:userId
 * Update user profile or role
 */
usersRouter.patch(['/users/:userId', '/v1/users/:userId'], requirePermission('users:manage'), async (req, res, next) => {
  try {
    const { userId } = req.params;
    const { name, role } = req.body;

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      return res.status(404).json({ code: 'RESOURCE_NOT_FOUND', message: 'User not found' });
    }

    if (req.tenantId && user.tenantId !== req.tenantId) {
      return res.status(403).json({ code: 'TENANT_SCOPE_VIOLATION', message: 'Access denied' });
    }

    const updated = await prisma.user.update({
      where: { id: userId },
      data: {
        ...(name && { name }),
        ...(role && { role: role.toUpperCase() }),
      },
    });

    await auditService.recordEvent({
      actorType: req.authMethod === 'jwt' ? 'USER' : 'API_KEY',
      actorId: req.userId || req.apiKey || 'system',
      tenantId: user.tenantId,
      action: 'user.update',
      resourceType: 'User',
      resourceId: userId,
      outcome: 'SUCCESS',
      correlationId: req.correlationId,
      metadata: { previousRole: user.role, newRole: updated.role },
    });

    res.json({
      id: updated.id,
      email: updated.email,
      name: updated.name,
      role: updated.role,
      status: updated.status,
      isActive: updated.status === 'ACTIVE',
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /v1/users/:userId/deactivate
 * Deactivate user and revoke all active sessions
 */
usersRouter.post(['/users/:userId/deactivate', '/v1/users/:userId/deactivate'], requirePermission('users:manage'), async (req, res, next) => {
  try {
    const { userId } = req.params;
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      return res.status(404).json({ code: 'RESOURCE_NOT_FOUND', message: 'User not found' });
    }

    if (req.tenantId && user.tenantId !== req.tenantId) {
      return res.status(403).json({ code: 'TENANT_SCOPE_VIOLATION', message: 'Access denied' });
    }

    await prisma.$transaction([
      prisma.user.update({
        where: { id: userId },
        data: { status: 'DEACTIVATED' },
      }),
      prisma.session.updateMany({
        where: { userId },
        data: { revokedAt: new Date() },
      }),
    ]);

    await auditService.recordEvent({
      actorType: req.authMethod === 'jwt' ? 'USER' : 'API_KEY',
      actorId: req.userId || req.apiKey || 'system',
      tenantId: user.tenantId,
      action: 'user.deactivate',
      resourceType: 'User',
      resourceId: userId,
      outcome: 'SUCCESS',
      correlationId: req.correlationId,
      metadata: { email: user.email },
    });

    res.json({ success: true, message: `User '${user.email}' has been deactivated and all sessions revoked.` });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /v1/users/:userId/reactivate
 * Reactivate a deactivated user
 */
usersRouter.post(['/users/:userId/reactivate', '/v1/users/:userId/reactivate'], requirePermission('users:manage'), async (req, res, next) => {
  try {
    const { userId } = req.params;
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      return res.status(404).json({ code: 'RESOURCE_NOT_FOUND', message: 'User not found' });
    }

    if (req.tenantId && user.tenantId !== req.tenantId) {
      return res.status(403).json({ code: 'TENANT_SCOPE_VIOLATION', message: 'Access denied' });
    }

    const updated = await prisma.user.update({
      where: { id: userId },
      data: { status: 'ACTIVE' },
    });

    await auditService.recordEvent({
      actorType: req.authMethod === 'jwt' ? 'USER' : 'API_KEY',
      actorId: req.userId || req.apiKey || 'system',
      tenantId: user.tenantId,
      action: 'user.reactivate',
      resourceType: 'User',
      resourceId: userId,
      outcome: 'SUCCESS',
      correlationId: req.correlationId,
      metadata: { email: user.email },
    });

    res.json({ success: true, message: `User '${user.email}' reactivated.` });
  } catch (err) {
    next(err);
  }
});
