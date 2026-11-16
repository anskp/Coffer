/**
 * @file modules/roles/roles.routes.js
 * @description System Roles, Permissions Catalog, and Access Control APIs for COFFER.
 */

import express from 'express';
import { prisma } from '../../db.js';
import { SYSTEM_PERMISSIONS, getPermissionsForRole } from '../../middleware/rbac.js';

export const rolesRouter = express.Router();

export const SYSTEM_ROLE_METADATA = [
  {
    role: 'OWNER',
    name: 'Workspace Owner',
    description: 'Full sovereign institutional control over workspace, policies, keys, and access.',
    isSystem: true,
  },
  {
    role: 'ADMIN',
    name: 'Administrator',
    description: 'Workspace administration, user management, and operational configuration.',
    isSystem: true,
  },
  {
    role: 'SECURITY_ADMIN',
    name: 'Security Administrator',
    description: 'Manages API principals, IP allowlists, credential rotations, and security settings.',
    isSystem: true,
  },
  {
    role: 'POLICY_ADMIN',
    name: 'Policy Administrator',
    description: 'Configures TAP transaction authorization rules, spending limits, and approval quorums.',
    isSystem: true,
  },
  {
    role: 'OPERATOR',
    name: 'Custody Operator',
    description: 'Initiates transfers, provisions vaults, and performs daily custodial operations.',
    isSystem: true,
  },
  {
    role: 'AUDITOR',
    name: 'Auditor',
    description: 'Read-only access to immutable audit trails, transaction records, and compliance data.',
    isSystem: true,
  },
  {
    role: 'VIEWER',
    name: 'Read-only Viewer',
    description: 'Read-only view of dashboards and public balances without signing or administrative authority.',
    isSystem: true,
  },
];

export const ALL_PERMISSIONS_CATALOG = [
  { code: 'workspace:read', category: 'Workspace', description: 'View workspace metadata and operational status' },
  { code: 'workspace:manage', category: 'Workspace', description: 'Modify workspace configuration and settings' },
  { code: 'users:read', category: 'Identity', description: 'View user roster and membership profiles' },
  { code: 'users:manage', category: 'Identity', description: 'Invite, update, deactivate, or reactivate operators' },
  { code: 'roles:read', category: 'Identity', description: 'Inspect roles, groups, and permission assignments' },
  { code: 'roles:manage', category: 'Identity', description: 'Create and modify operator groups and role mappings' },
  { code: 'api_principals:read', category: 'Security', description: 'View API principals, IP allowlists, and key metadata' },
  { code: 'api_principals:manage', category: 'Security', description: 'Create API principals, rotate keys, revoke credentials, and manage IP allowlists' },
  { code: 'audit:read', category: 'Compliance', description: 'Read immutable audit event trail and hash chains' },
  { code: 'health:read', category: 'Operations', description: 'View service liveness, readiness, and node telemetry' },
  { code: 'vaults:read', category: 'Custody', description: 'View vault accounts, asset balances, and deposit addresses' },
  { code: 'vaults:manage', category: 'Custody', description: 'Create vaults, activate assets, and derive addresses' },
  { code: 'transactions:read', category: 'Transfers', description: 'View transaction lifecycle, fees, and confirmations' },
  { code: 'transactions:create', category: 'Transfers', description: 'Construct and submit transfer intents to policy engine' },
  { code: 'transactions:approve', category: 'Transfers', description: 'Cast TAP quorum votes to authorize cryptographic signing' },
  { code: 'policy:manage', category: 'Policy', description: 'Author and publish Transaction Authorization Policies (TAP)' },
];

/**
 * GET /v1/roles
 * List system roles and custom workspace roles with explicit permission lists
 */
rolesRouter.get(['/roles', '/v1/roles'], async (req, res, next) => {
  try {
    const tenantId = req.tenantId;

    // Get custom roles from database
    const dbRoles = await prisma.appRole.findMany({
      where: tenantId ? { workspace: { tenantId } } : {},
      include: {
        permissions: {
          include: { permission: true },
        },
      },
    });

    const systemRoles = SYSTEM_ROLE_METADATA.map((r) => ({
      ...r,
      permissions: getPermissionsForRole(r.role),
    }));

    const customRoles = dbRoles.map((r) => ({
      role: r.name,
      name: r.name,
      description: r.description,
      isSystem: false,
      workspaceId: r.workspaceId,
      permissions: r.permissions.map((p) => p.permission.name),
    }));

    res.json([...systemRoles, ...customRoles]);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /v1/permissions
 * List all institutional permissions supported by COFFER
 */
rolesRouter.get(['/permissions', '/v1/permissions'], (req, res) => {
  res.json(ALL_PERMISSIONS_CATALOG);
});

