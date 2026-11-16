/**
 * @file modules/auth/auth.routes.js
 * @description Authentication and Session Management API for COFFER.
 */

import express from 'express';
import { prisma } from '../../db.js';
import { authService } from '../../services/authService.js';
import { getPermissionsForRole } from '../../middleware/rbac.js';

export const authRouter = express.Router();

/**
 * POST /v1/auth/register
 * Institutional organization onboarding and initial OWNER user registration
 */
authRouter.post('/register', async (req, res, next) => {
  const clientIp = req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1';
  const userAgent = req.headers['user-agent'] || 'unknown';

  try {
    const { organizationName, workspaceName, name, email, password } = req.body || {};

    if (!organizationName || !email || !password) {
      return res.status(400).json({
        code: 'VALIDATION_ERROR',
        message: 'Organization name, work email, and master password are required',
      });
    }

    const session = await authService.register({
      organizationName,
      workspaceName,
      name,
      email,
      password,
      userAgent,
      ipAddress: clientIp,
    });

    const permissions = getPermissionsForRole(session.user.role);

    res.status(201).json({
      accessToken: session.accessToken,
      refreshToken: session.refreshToken,
      expiresIn: session.expiresIn,
      user: {
        ...session.user,
        permissions,
      },
      workspaces: session.workspaces,
    });
  } catch (err) {
    if (err.message.includes('already exists') || err.message.includes('must be at least')) {
      return res.status(400).json({
        code: 'REGISTRATION_ERROR',
        message: err.message,
      });
    }
    next(err);
  }
});

/**
 * POST /v1/auth/login
 * Institutional console login with email and password
 */
authRouter.post('/login', async (req, res, next) => {
  const clientIp = req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1';
  const userAgent = req.headers['user-agent'] || 'unknown';

  try {
    const { email, password, workspaceId } = req.body || {};

    if (!email || !password) {
      return res.status(400).json({
        code: 'VALIDATION_ERROR',
        message: 'Email and password are required',
      });
    }

    const session = await authService.login({
      email: email.trim().toLowerCase(),
      password,
      userAgent,
      ipAddress: clientIp,
      workspaceId,
    });

    const permissions = getPermissionsForRole(session.user.role);

    res.json({
      accessToken: session.accessToken,
      refreshToken: session.refreshToken,
      expiresIn: session.expiresIn,
      user: {
        ...session.user,
        permissions,
      },
      workspaces: session.workspaces,
    });
  } catch (err) {
    if (err.message.includes('Invalid email or password') || err.message.includes('deactivated')) {
      return res.status(401).json({
        code: 'UNAUTHENTICATED',
        message: err.message,
      });
    }
    next(err);
  }
});

/**
 * POST /v1/auth/refresh
 * Refresh access token using active refresh token
 */
authRouter.post('/refresh', async (req, res, next) => {
  try {
    const { refreshToken } = req.body || {};
    if (!refreshToken) {
      return res.status(400).json({
        code: 'VALIDATION_ERROR',
        message: 'Refresh token is required',
      });
    }

    const result = await authService.refreshAccessToken(refreshToken);
    res.json(result);
  } catch (err) {
    return res.status(401).json({
      code: 'UNAUTHENTICATED',
      message: err.message,
    });
  }
});

/**
 * POST /v1/auth/logout
 * Revoke session and log out
 */
authRouter.post('/logout', async (req, res, next) => {
  try {
    const { refreshToken } = req.body || {};
    if (refreshToken) {
      await authService.logout(refreshToken, req.userId);
    }
    res.json({ success: true, message: 'Logged out successfully' });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /v1/auth/me
 * Retrieve current authenticated session identity, role, and permissions
 */
authRouter.get('/me', async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        code: 'UNAUTHENTICATED',
        message: 'Authorization bearer token required',
      });
    }

    const token = authHeader.substring(7);
    const decoded = await authService.verifyAccessToken(token);

    if (!decoded || !decoded.userId) {
      return res.status(401).json({
        code: 'UNAUTHENTICATED',
        message: 'Invalid or expired access token',
      });
    }

    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      include: {
        memberships: {
          include: { workspace: true },
        },
      },
    });

    if (!user || user.status !== 'ACTIVE') {
      return res.status(401).json({
        code: 'UNAUTHENTICATED',
        message: 'User account not found or deactivated',
      });
    }

    const permissions = getPermissionsForRole(user.role);

    res.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name || user.email.split('@')[0],
        role: user.role,
        tenantId: user.tenantId,
        permissions,
        createdAt: user.createdAt,
      },
      workspaces: user.memberships.map((m) => ({
        id: m.workspace.id,
        name: m.workspace.name,
        role: m.role,
      })),
    });
  } catch (err) {
    next(err);
  }
});
