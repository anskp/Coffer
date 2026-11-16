/**
 * @file middleware/rbac.js
 * @description Role-Based Access Control and Explicit Granular Permission Enforcement.
 */

import { prisma } from '../db.js';

// Canonical role-to-permission mapping for system roles
export const SYSTEM_ROLE_PERMISSIONS = {
  OWNER: ['*'],
  ADMIN: ['*'],
  SECURITY_ADMIN: [
    'workspace:read',
    'users:read',
    'users:manage',
    'groups:manage',
    'roles:read',
    'roles:manage',
    'api_principals:read',
    'api_principals:manage',
    'audit:read',
    'health:read',
  ],
  POLICY_ADMIN: [
    'workspace:read',
    'users:read',
    'audit:read',
    'health:read',
  ],
  OPERATOR: [
    'workspace:read',
    'users:read',
    'audit:read',
    'health:read',
  ],
  AUDITOR: [
    'workspace:read',
    'users:read',
    'roles:read',
    'api_principals:read',
    'audit:read',
    'health:read',
  ],
  VIEWER: [
    'workspace:read',
    'health:read',
  ],
};

export const SYSTEM_PERMISSIONS = [
  'workspace:read',
  'workspace:manage',
  'users:read',
  'users:manage',
  'roles:read',
  'roles:manage',
  'groups:manage',
  'api_principals:read',
  'api_principals:manage',
  'audit:read',
  'health:read',
  'vaults:read',
  'vaults:manage',
  'transactions:read',
  'transactions:sign',
];

export function getPermissionsForRole(role) {
  const norm = (role || '').toUpperCase();
  if (norm === 'OWNER' || norm === 'ADMIN') {
    return SYSTEM_PERMISSIONS;
  }
  return SYSTEM_ROLE_PERMISSIONS[norm] || [];
}

/**
 * Middleware factory to enforce a required permission code on the current request.
 * @param {string} requiredPermission - e.g. "users:manage", "workspace:read"
 */
export function requirePermission(requiredPermission) {
  return async (req, res, next) => {
    try {
      const userRole = req.user?.role || req.apiPrincipal?.role || 'VIEWER';

      // 1. Check system role mapping
      const granted = SYSTEM_ROLE_PERMISSIONS[userRole] || [];
      if (granted.includes('*') || granted.includes(requiredPermission)) {
        return next();
      }

      // 2. Check custom DB role permissions if tenant has defined custom roles
      if (req.user?.roleId) {
        const hasDbPerm = await prisma.rolePermission.findFirst({
          where: {
            roleId: req.user.roleId,
            permission: { code: requiredPermission },
          },
        });
        if (hasDbPerm) {
          return next();
        }
      }

      return res.status(403).json({
        code: 'FORBIDDEN',
        message: `Forbidden: Actor lacks mandatory permission '${requiredPermission}'`,
        requiredPermission,
        role: userRole,
      });
    } catch (err) {
      next(err);
    }
  };
}

/**
 * Middleware factory to require one of a list of roles.
 * @param {string[]} allowedRoles - e.g. ['OWNER', 'ADMIN']
 */
export function requireRole(allowedRoles = []) {
  return (req, res, next) => {
    const role = req.user?.role || req.apiPrincipal?.role;
    if (!role || !allowedRoles.includes(role)) {
      return res.status(403).json({
        code: 'FORBIDDEN',
        message: `Forbidden: Required role in [${allowedRoles.join(', ')}]`,
      });
    }
    next();
  };
}

