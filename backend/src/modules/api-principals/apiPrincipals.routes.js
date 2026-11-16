/**
 * @file modules/api-principals/apiPrincipals.routes.js
 * @description Machine API Principal Lifecycle, Secret Issuance/Rotation, and IP Allowlists for COFFER.
 */

import express from 'express';
import crypto from 'node:crypto';
import { prisma } from '../../db.js';
import { requirePermission } from '../../middleware/rbac.js';
import { auditService } from '../../services/auditService.js';

export const apiPrincipalsRouter = express.Router();

/**
 * GET /v1/api_principals
 * List API principals in tenant workspace (secrets are never returned)
 */
apiPrincipalsRouter.get(['/api_principals', '/v1/api_principals'], async (req, res, next) => {
  try {
    const tenantId = req.tenantId;
    const principals = await prisma.apiPrincipal.findMany({
      where: tenantId ? { tenantId } : {},
      include: {
        workspace: true,
        credentials: {
          select: {
            id: true,
            keyId: true,
            status: true,
            revokedAt: true,
            createdAt: true,
            lastUsedAt: true,
            expiresAt: true,
          },
        },
        ipEntries: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json(
      principals.map((p) => {
        const activeCred = p.credentials.find((c) => c.status === 'ACTIVE');
        return {
          id: p.id,
          workspaceId: p.workspaceId,
          workspaceName: p.workspace?.name,
          name: p.name,
          apiKey: p.apiKey,
          role: p.role,
          status: p.status,
          createdAt: p.createdAt,
          revokedAt: p.revokedAt,
          lastUsedAt: activeCred?.lastUsedAt || null,
          allowedIps: p.ipEntries.map((ip) => ip.ipOrCidr),
        };
      })
    );
  } catch (err) {
    next(err);
  }
});

/**
 * POST /v1/api_principals
 * Create API Principal and issue ONE-TIME secret
 */
apiPrincipalsRouter.post(['/api_principals', '/v1/api_principals'], requirePermission('api_principals:manage'), async (req, res, next) => {
  try {
    const { name, role = 'OPERATOR', workspaceId, allowedIps = [] } = req.body;

    if (!name) {
      return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Name is required' });
    }

    const tenantId = req.tenantId || (await prisma.tenant.findFirst())?.id;
    let targetWorkspaceId = workspaceId;
    if (!targetWorkspaceId) {
      const ws = await prisma.workspace.findFirst({
        where: tenantId ? { tenantId } : {},
      });
      targetWorkspaceId = ws?.id;
    }

    // Generate API Key ID and one-time secret
    const apiKey = `cpr_key_${crypto.randomBytes(16).toString('hex')}`;
    const oneTimeSecret = `cpr_sec_${crypto.randomBytes(32).toString('hex')}`;
    const secretHash = crypto.createHash('sha256').update(oneTimeSecret).digest('hex');
    const keyId = `key_live_${crypto.randomBytes(8).toString('hex')}`;

    const result = await prisma.$transaction(async (tx) => {
      const principal = await tx.apiPrincipal.create({
        data: {
          tenantId,
          workspaceId: targetWorkspaceId,
          name: name.trim(),
          apiKey,
          publicKeyPem: 'MOCK_PUBLIC_KEY_PEM_PLACEHOLDER',
          role: role.toUpperCase(),
          status: 'ACTIVE',
        },
      });

      await tx.apiCredential.create({
        data: {
          apiPrincipalId: principal.id,
          keyId,
          secretHash,
          status: 'ACTIVE',
        },
      });

      if (Array.isArray(allowedIps) && allowedIps.length > 0) {
        await tx.ipAllowlistEntry.createMany({
          data: allowedIps.map((ipOrCidr) => ({
            apiPrincipalId: principal.id,
            ipOrCidr: String(ipOrCidr).trim(),
          })),
        });
      }

      return principal;
    });

    await auditService.recordEvent({
      actorType: req.authMethod === 'jwt' ? 'USER' : 'API_KEY',
      actorId: req.userId || req.apiKey || 'system',
      tenantId,
      workspaceId: targetWorkspaceId,
      action: 'api_principal.create',
      resourceType: 'ApiPrincipal',
      resourceId: result.id,
      outcome: 'SUCCESS',
      correlationId: req.correlationId,
      metadata: { name: result.name, apiKey: result.apiKey, role: result.role },
    });

    res.status(201).json({
      id: result.id,
      name: result.name,
      apiKey: result.apiKey,
      role: result.role,
      workspaceId: result.workspaceId,
      secret: oneTimeSecret,
      warning: 'Store this secret securely now. It will NEVER be shown again.',
      createdAt: result.createdAt,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /v1/api_principals/:id
 * Retrieve API principal details
 */
apiPrincipalsRouter.get(['/api_principals/:id', '/v1/api_principals/:id'], async (req, res, next) => {
  try {
    const { id } = req.params;
    const principal = await prisma.apiPrincipal.findUnique({
      where: { id },
      include: {
        workspace: true,
        credentials: {
          select: {
            id: true,
            keyId: true,
            status: true,
            revokedAt: true,
            createdAt: true,
            lastUsedAt: true,
          },
        },
        ipEntries: true,
      },
    });

    if (!principal) {
      return res.status(404).json({ code: 'RESOURCE_NOT_FOUND', message: 'API Principal not found' });
    }

    if (req.tenantId && principal.tenantId !== req.tenantId) {
      return res.status(403).json({ code: 'TENANT_SCOPE_VIOLATION', message: 'Access denied' });
    }

    const activeCred = principal.credentials.find((c) => c.status === 'ACTIVE');

    res.json({
      id: principal.id,
      tenantId: principal.tenantId,
      workspaceId: principal.workspaceId,
      workspaceName: principal.workspace?.name,
      name: principal.name,
      apiKey: principal.apiKey,
      role: principal.role,
      status: principal.status,
      createdAt: principal.createdAt,
      revokedAt: principal.revokedAt,
      lastUsedAt: activeCred?.lastUsedAt || null,
      credentials: principal.credentials,
      ipAllowlist: principal.ipEntries.map((e) => ({
        id: e.id,
        ipOrCidr: e.ipOrCidr,
        description: e.description,
        createdAt: e.createdAt,
      })),
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /v1/api_principals/:id/rotate
 * Rotate API secret and return new one-time secret
 */
apiPrincipalsRouter.post(['/api_principals/:id/rotate', '/v1/api_principals/:id/rotate'], requirePermission('api_principals:manage'), async (req, res, next) => {
  try {
    const { id } = req.params;
    const principal = await prisma.apiPrincipal.findUnique({
      where: { id },
    });

    if (!principal) {
      return res.status(404).json({ code: 'RESOURCE_NOT_FOUND', message: 'API Principal not found' });
    }

    if (req.tenantId && principal.tenantId !== req.tenantId) {
      return res.status(403).json({ code: 'TENANT_SCOPE_VIOLATION', message: 'Access denied' });
    }

    const newSecret = `cpr_sec_${crypto.randomBytes(32).toString('hex')}`;
    const newSecretHash = crypto.createHash('sha256').update(newSecret).digest('hex');
    const newKeyId = `key_live_${crypto.randomBytes(8).toString('hex')}`;

    await prisma.$transaction([
      prisma.apiCredential.updateMany({
        where: { apiPrincipalId: id, status: 'ACTIVE' },
        data: { status: 'REVOKED', revokedAt: new Date() },
      }),
      prisma.apiCredential.create({
        data: {
          apiPrincipalId: id,
          keyId: newKeyId,
          secretHash: newSecretHash,
          status: 'ACTIVE',
        },
      }),
    ]);

    await auditService.recordEvent({
      actorType: req.authMethod === 'jwt' ? 'USER' : 'API_KEY',
      actorId: req.userId || req.apiKey || 'system',
      tenantId: principal.tenantId,
      workspaceId: principal.workspaceId,
      action: 'api_principal.rotate_secret',
      resourceType: 'ApiPrincipal',
      resourceId: id,
      outcome: 'SUCCESS',
      correlationId: req.correlationId,
      metadata: { apiKey: principal.apiKey, newKeyId },
    });

    res.json({
      id: principal.id,
      apiKey: principal.apiKey,
      keyId: newKeyId,
      secret: newSecret,
      warning: 'Store this secret securely now. It will NEVER be shown again.',
      rotatedAt: new Date(),
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /v1/api_principals/:id/revoke
 * Revoke API principal immediately
 */
apiPrincipalsRouter.post(['/api_principals/:id/revoke', '/v1/api_principals/:id/revoke'], requirePermission('api_principals:manage'), async (req, res, next) => {
  try {
    const { id } = req.params;
    const principal = await prisma.apiPrincipal.findUnique({
      where: { id },
    });

    if (!principal) {
      return res.status(404).json({ code: 'RESOURCE_NOT_FOUND', message: 'API Principal not found' });
    }

    if (req.tenantId && principal.tenantId !== req.tenantId) {
      return res.status(403).json({ code: 'TENANT_SCOPE_VIOLATION', message: 'Access denied' });
    }

    await prisma.$transaction([
      prisma.apiPrincipal.update({
        where: { id },
        data: { status: 'REVOKED', revokedAt: new Date() },
      }),
      prisma.apiCredential.updateMany({
        where: { apiPrincipalId: id, status: 'ACTIVE' },
        data: { status: 'REVOKED', revokedAt: new Date() },
      }),
    ]);

    await auditService.recordEvent({
      actorType: req.authMethod === 'jwt' ? 'USER' : 'API_KEY',
      actorId: req.userId || req.apiKey || 'system',
      tenantId: principal.tenantId,
      workspaceId: principal.workspaceId,
      action: 'api_principal.revoke',
      resourceType: 'ApiPrincipal',
      resourceId: id,
      outcome: 'SUCCESS',
      correlationId: req.correlationId,
      metadata: { apiKey: principal.apiKey },
    });

    res.json({ success: true, message: `API Principal '${principal.name}' has been revoked.` });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /v1/api_principals/:id/ip_allowlist
 */
apiPrincipalsRouter.get(['/api_principals/:id/ip_allowlist', '/v1/api_principals/:id/ip_allowlist'], async (req, res, next) => {
  try {
    const { id } = req.params;
    const entries = await prisma.ipAllowlistEntry.findMany({
      where: { apiPrincipalId: id },
      orderBy: { createdAt: 'desc' },
    });
    res.json(entries);
  } catch (err) {
    next(err);
  }
});

/**
 * POST /v1/api_principals/:id/ip_allowlist
 */
apiPrincipalsRouter.post(['/api_principals/:id/ip_allowlist', '/v1/api_principals/:id/ip_allowlist'], requirePermission('api_principals:manage'), async (req, res, next) => {
  try {
    const { id } = req.params;
    const { ipOrCidr, cidr, description } = req.body;
    const targetCidr = ipOrCidr || cidr;

    if (!targetCidr) {
      return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'CIDR or IP is required' });
    }

    const principal = await prisma.apiPrincipal.findUnique({
      where: { id },
    });

    if (!principal) {
      return res.status(404).json({ code: 'RESOURCE_NOT_FOUND', message: 'API Principal not found' });
    }

    if (req.tenantId && principal.tenantId !== req.tenantId) {
      return res.status(403).json({ code: 'TENANT_SCOPE_VIOLATION', message: 'Access denied' });
    }

    const entry = await prisma.ipAllowlistEntry.create({
      data: {
        apiPrincipalId: id,
        ipOrCidr: String(targetCidr).trim(),
        description: description ? String(description).trim() : null,
      },
    });

    await auditService.recordEvent({
      actorType: req.authMethod === 'jwt' ? 'USER' : 'API_KEY',
      actorId: req.userId || req.apiKey || 'system',
      tenantId: principal.tenantId,
      workspaceId: principal.workspaceId,
      action: 'api_principal.add_ip_allowlist',
      resourceType: 'IpAllowlistEntry',
      resourceId: entry.id,
      outcome: 'SUCCESS',
      correlationId: req.correlationId,
      metadata: { ipOrCidr: entry.ipOrCidr, principalId: id },
    });

    res.status(201).json(entry);
  } catch (err) {
    next(err);
  }
});

/**
 * DELETE /v1/api_principals/:id/ip_allowlist/:ipId
 */
apiPrincipalsRouter.delete(['/api_principals/:id/ip_allowlist/:ipId', '/v1/api_principals/:id/ip_allowlist/:ipId'], requirePermission('api_principals:manage'), async (req, res, next) => {
  try {
    const { id, ipId } = req.params;

    const entry = await prisma.ipAllowlistEntry.findUnique({
      where: { id: ipId },
      include: { apiPrincipal: true },
    });

    if (!entry || entry.apiPrincipalId !== id) {
      return res.status(404).json({ code: 'RESOURCE_NOT_FOUND', message: 'IP allowlist entry not found' });
    }

    if (req.tenantId && entry.apiPrincipal.tenantId !== req.tenantId) {
      return res.status(403).json({ code: 'TENANT_SCOPE_VIOLATION', message: 'Access denied' });
    }

    await prisma.ipAllowlistEntry.delete({ where: { id: ipId } });

    await auditService.recordEvent({
      actorType: req.authMethod === 'jwt' ? 'USER' : 'API_KEY',
      actorId: req.userId || req.apiKey || 'system',
      tenantId: entry.apiPrincipal.tenantId,
      workspaceId: entry.apiPrincipal.workspaceId,
      action: 'api_principal.remove_ip_allowlist',
      resourceType: 'IpAllowlistEntry',
      resourceId: ipId,
      outcome: 'SUCCESS',
      correlationId: req.correlationId,
      metadata: { removedCidr: entry.ipOrCidr },
    });

    res.json({ success: true, message: 'IP allowlist entry removed' });
  } catch (err) {
    next(err);
  }
});
