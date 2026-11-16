/**
 * @file services/authService.js
 * @description Authentication, Session Management, JWT Token Issuance & IP Allowlist Verification.
 */

import crypto from 'node:crypto';
import * as jose from 'jose';
import { prisma } from '../db.js';
import { passwordService } from './passwordService.js';
import { auditService } from './auditService.js';

// Secret key for Console session JWTs
const JWT_SECRET = Buffer.from(process.env.SESSION_JWT_SECRET || 'coffer_super_secure_institutional_session_jwt_secret_2026_at_least_32_bytes');
const ACCESS_TOKEN_TTL = '1h';
const REFRESH_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export const authService = {
  /**
   * Authenticates human user credentials and issues access & refresh tokens.
   */
  async login({ email, password, userAgent = null, ipAddress = null }) {
    const user = await prisma.user.findUnique({
      where: { email },
      include: {
        tenant: true,
        memberships: { include: { workspace: true } },
      },
    });

    if (!user) {
      throw new Error('Invalid email or password');
    }

    if (user.status !== 'ACTIVE') {
      await auditService.record({
        tenantId: user.tenantId,
        actorType: 'USER',
        actorId: user.id,
        action: 'AUTH_BLOCKED_DEACTIVATED',
        resourceType: 'User',
        resourceId: user.id,
        ipAddress,
        outcome: 'FAILURE',
        reason: 'User account is deactivated or suspended',
      });
      throw new Error('Account is deactivated or suspended');
    }

    const isValid = await passwordService.verifyPassword(password, user.passwordHash);
    if (!isValid) {
      await auditService.record({
        tenantId: user.tenantId,
        actorType: 'USER',
        actorId: user.id,
        action: 'AUTH_FAILED_CREDENTIALS',
        resourceType: 'User',
        resourceId: user.id,
        ipAddress,
        outcome: 'FAILURE',
        reason: 'Incorrect password',
      });
      throw new Error('Invalid email or password');
    }

    // Generate JWT access token
    const primaryWorkspaceId = user.memberships[0]?.workspaceId || null;
    const token = await new jose.SignJWT({
      userId: user.id,
      tenantId: user.tenantId,
      workspaceId: primaryWorkspaceId,
      email: user.email,
      role: user.role,
    })
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuedAt()
      .setExpirationTime(ACCESS_TOKEN_TTL)
      .sign(JWT_SECRET);

    // Create persistent session for refresh and revocation tracking
    const rawRefreshToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawRefreshToken).digest('hex');
    const expiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_MS);

    await prisma.session.create({
      data: {
        userId: user.id,
        tokenHash,
        userAgent,
        ipAddress,
        expiresAt,
      },
    });

    await auditService.record({
      tenantId: user.tenantId,
      actorType: 'USER',
      actorId: user.id,
      action: 'LOGIN',
      resourceType: 'Session',
      resourceId: user.id,
      ipAddress,
      outcome: 'SUCCESS',
    });

    return {
      accessToken: token,
      refreshToken: rawRefreshToken,
      expiresIn: 3600,
      user: {
        id: user.id,
        tenantId: user.tenantId,
        workspaceId: primaryWorkspaceId,
        email: user.email,
        name: user.name || user.email.split('@')[0],
        role: user.role,
      },
    };
  },

  /**
   * Registers a new institution (Tenant), primary Workspace, and initial OWNER User.
   */
  async register({ organizationName, workspaceName = 'Main Treasury', name, email, password, userAgent = null, ipAddress = null }) {
    if (!organizationName || organizationName.trim().length < 2) {
      throw new Error('Organization name must be at least 2 characters long');
    }
    if (!email || !email.includes('@')) {
      throw new Error('A valid institutional email address is required');
    }
    if (!password || password.length < 8) {
      throw new Error('Master password must be at least 8 characters long');
    }

    const normalizedEmail = email.trim().toLowerCase();
    const normalizedOrg = organizationName.trim();

    // Check if user already exists
    const existingUser = await prisma.user.findFirst({
      where: { email: normalizedEmail },
    });
    if (existingUser) {
      throw new Error(`An account with email '${normalizedEmail}' already exists`);
    }

    // Check if tenant already exists, or generate unique suffix if needed
    let tenantName = normalizedOrg;
    const existingTenant = await prisma.tenant.findUnique({
      where: { name: tenantName },
    });
    if (existingTenant) {
      tenantName = `${normalizedOrg} (${Date.now().toString(36)})`;
    }

    // Hash master password with scrypt
    const passwordHash = await passwordService.hashPassword(password);

    // Atomically create Tenant, Workspace, User, Membership, and Default TAP Policy
    const result = await prisma.$transaction(async (tx) => {
      // 1. Tenant
      const tenant = await tx.tenant.create({
        data: { name: tenantName },
      });

      // 2. Primary Workspace
      const workspace = await tx.workspace.create({
        data: {
          tenantId: tenant.id,
          name: workspaceName?.trim() || 'Main Treasury',
        },
      });

      // 3. Owner User
      const user = await tx.user.create({
        data: {
          tenantId: tenant.id,
          email: normalizedEmail,
          name: name ? name.trim() : normalizedEmail.split('@')[0],
          role: 'OWNER',
          passwordHash,
          status: 'ACTIVE',
        },
      });

      // 4. Workspace Membership
      await tx.workspaceMembership.create({
        data: {
          workspaceId: workspace.id,
          userId: user.id,
          role: 'OWNER',
        },
      });

      // 5. Default Institutional Dual-Control Policy
      await tx.policy.create({
        data: {
          tenantId: tenant.id,
          name: 'Institutional Default Security Policy',
          status: 'ACTIVE',
          versions: {
            create: {
              versionNumber: 1,
              rulesJson: [
                {
                  id: 'rule_amount_threshold',
                  type: 'AMOUNT_THRESHOLD',
                  thresholdUSD: 10000,
                  requiredApprovers: 2,
                  roles: ['OWNER', 'ADMIN', 'SIGNER'],
                },
                {
                  id: 'rule_network_scope',
                  type: 'NETWORK_SCOPE',
                  enabled: true,
                  allowedNetworks: [
                    'ethereum-sepolia',
                    'ethereum-mainnet',
                    'bnb-testnet',
                    'bnb-mainnet',
                    'polygon-amoy',
                    'polygon-mainnet',
                    'bitcoin-testnet',
                    'bitcoin-mainnet',
                    'solana-devnet',
                    'solana-mainnet',
                    'tron-nile',
                    'tron-mainnet',
                  ],
                },
                {
                  id: 'rule_allowlist_only',
                  type: 'DESTINATION_ALLOWLIST',
                  enforceAllowlist: false,
                },
              ],
            },
          },
        },
      });

      return { tenant, workspace, user };
    });

    // Automatically issue session for instant login
    const token = await new jose.SignJWT({
      userId: result.user.id,
      tenantId: result.tenant.id,
      workspaceId: result.workspace.id,
      email: result.user.email,
      role: result.user.role,
    })
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuedAt()
      .setExpirationTime(ACCESS_TOKEN_TTL)
      .sign(JWT_SECRET);

    const rawRefreshToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawRefreshToken).digest('hex');
    const expiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_MS);

    await prisma.session.create({
      data: {
        userId: result.user.id,
        tokenHash,
        userAgent,
        ipAddress,
        expiresAt,
      },
    });

    await auditService.record({
      tenantId: result.tenant.id,
      actorType: 'USER',
      actorId: result.user.id,
      action: 'ORGANIZATION_REGISTERED',
      resourceType: 'Tenant',
      resourceId: result.tenant.id,
      ipAddress,
      outcome: 'SUCCESS',
      metadata: { organizationName: tenantName, email: normalizedEmail },
    }).catch(() => {});

    return {
      accessToken: token,
      refreshToken: rawRefreshToken,
      expiresIn: 3600,
      user: {
        id: result.user.id,
        tenantId: result.tenant.id,
        workspaceId: result.workspace.id,
        email: result.user.email,
        name: result.user.name,
        role: result.user.role,
      },
      workspaces: [
        {
          id: result.workspace.id,
          name: result.workspace.name,
          role: 'OWNER',
        },
      ],
    };
  },

  /**
   * Generates a signed access token with standard payload.
   */
  async generateAccessToken(payload) {
    return new jose.SignJWT(payload)
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuedAt()
      .setExpirationTime(ACCESS_TOKEN_TTL)
      .sign(JWT_SECRET);
  },

  /**
   * Verifies an access token and returns payload.
   */
  async verifyAccessToken(token) {
    try {
      const { payload } = await jose.jwtVerify(token, JWT_SECRET);
      return payload;
    } catch {
      return null;
    }
  },

  /**
   * Revokes an active session (Logout).
   */
  async logout(rawRefreshToken, userId = null) {
    if (!rawRefreshToken) return;

    const tokenHash = crypto.createHash('sha256').update(rawRefreshToken).digest('hex');
    const session = await prisma.session.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (session) {
      await prisma.session.update({
        where: { id: session.id },
        data: { revokedAt: new Date() },
      });

      await auditService.record({
        tenantId: session.user.tenantId,
        actorType: 'USER',
        actorId: session.userId,
        action: 'LOGOUT',
        resourceType: 'Session',
        resourceId: session.id,
        outcome: 'SUCCESS',
      });
    }
  },

  /**
   * Refreshes an expired access token using a valid session refresh token.
   */
  async refreshAccessToken(rawRefreshToken) {
    const tokenHash = crypto.createHash('sha256').update(rawRefreshToken).digest('hex');
    const session = await prisma.session.findUnique({
      where: { tokenHash },
      include: { user: { include: { memberships: true } } },
    });

    if (!session || session.revokedAt || session.expiresAt < new Date()) {
      throw new Error('Invalid or expired refresh token');
    }

    if (session.user.status !== 'ACTIVE') {
      throw new Error('Account is deactivated or suspended');
    }

    const primaryWorkspaceId = session.user.memberships[0]?.workspaceId || null;
    const newAccessToken = await new jose.SignJWT({
      userId: session.user.id,
      tenantId: session.user.tenantId,
      workspaceId: primaryWorkspaceId,
      email: session.user.email,
      role: session.user.role,
    })
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuedAt()
      .setExpirationTime(ACCESS_TOKEN_TTL)
      .sign(JWT_SECRET);

    return {
      accessToken: newAccessToken,
      expiresIn: 3600,
    };
  },

  /**
   * IP Allowlist Validation: checks if client IP matches allowed CIDRs or exact IPs.
   */
  isIpAllowed(clientIp, allowlistEntries = []) {
    if (!allowlistEntries || allowlistEntries.length === 0) {
      return true; // No allowlist restriction configured
    }

    const cleanClientIp = (clientIp || '').replace(/^::ffff:/, '');
    for (const entry of allowlistEntries) {
      const allowed = (entry.ipOrCidr || entry || '').trim();
      if (allowed === '*' || allowed === '0.0.0.0/0') return true;
      if (allowed === cleanClientIp) return true;

      // CIDR matching logic
      if (allowed.includes('/')) {
        const [subnet, bitsStr] = allowed.split('/');
        const bits = parseInt(bitsStr, 10);
        if (this.cidrContains(subnet, bits, cleanClientIp)) {
          return true;
        }
      }
    }
    return false;
  },

  cidrContains(subnet, bits, ip) {
    try {
      const ipNum = ip.split('.').reduce((acc, oct) => (acc << 8) + parseInt(oct, 10), 0) >>> 0;
      const subnetNum = subnet.split('.').reduce((acc, oct) => (acc << 8) + parseInt(oct, 10), 0) >>> 0;
      const mask = bits === 0 ? 0 : (~0 << (32 - bits)) >>> 0;
      return (ipNum & mask) === (subnetNum & mask);
    } catch {
      return false;
    }
  },
};

