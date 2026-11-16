/**
 * @file test/part1_identity_rbac.test.js
 * @description Identity, Access Control, Password Security, API Principals, and Audit Trail Tests.
 */

import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { app } from '../src/app.js';
import { prisma } from '../src/db.js';
import { passwordService } from '../src/services/passwordService.js';
import { authService } from '../src/services/authService.js';
import { getPermissionsForRole } from '../src/middleware/rbac.js';

describe('Part 1: Identity, RBAC, Authentication & Security Services', () => {
  let server;
  let baseUrl;
  let testTenant;
  let testWorkspace;
  let testUser;
  let authTokens;
  let createdPrincipalId;

  before(async () => {
    await prisma.$connect();
    server = app.listen(0);
    const port = server.address().port;
    baseUrl = `http://127.0.0.1:${port}`;

    // Create unique test tenant and workspace
    testTenant = await prisma.tenant.create({
      data: {
        name: `Test Tenant ${Date.now()}`,
      },
    });

    testWorkspace = await prisma.workspace.create({
      data: {
        tenantId: testTenant.id,
        name: 'Test Treasury Workspace',
        status: 'ACTIVE',
      },
    });
  });

  after(async () => {
    // Cleanup created test records
    try {
      if (testTenant) {
        await prisma.tenant.delete({ where: { id: testTenant.id } }).catch(() => {});
      }
    } catch {}
    server.close();
    await prisma.$disconnect();
  });

  describe('1. Cryptographic Password Service', () => {
    test('hashes password using scrypt with unique salt', async () => {
      const password = 'SuperSecretInstitutionalPassword2026!';
      const hash1 = await passwordService.hashPassword(password);
      const hash2 = await passwordService.hashPassword(password);

      assert.ok(hash1.startsWith('scrypt$'), 'Hash should use scrypt prefix');
      assert.notStrictEqual(hash1, hash2, 'Salts must be cryptographically unique');
    });

    test('verifies correct password and rejects invalid password', async () => {
      const password = 'CorrectPassword123!';
      const hash = await passwordService.hashPassword(password);

      const isMatch = await passwordService.verifyPassword(password, hash);
      const isWrong = await passwordService.verifyPassword('WrongPassword!', hash);

      assert.strictEqual(isMatch, true);
      assert.strictEqual(isWrong, false);
    });
  });

  describe('2. IP Allowlist CIDR Matcher', () => {
    test('permits exact IP and CIDR subnet matches', () => {
      const allowlist = ['192.168.1.0/24', '10.0.5.21'];

      assert.strictEqual(authService.isIpAllowed('192.168.1.50', allowlist), true);
      assert.strictEqual(authService.isIpAllowed('192.168.1.254', allowlist), true);
      assert.strictEqual(authService.isIpAllowed('10.0.5.21', allowlist), true);
      assert.strictEqual(authService.isIpAllowed('10.0.5.22', allowlist), false);
      assert.strictEqual(authService.isIpAllowed('172.16.0.1', allowlist), false);
    });

    test('permits open allowlist (0.0.0.0/0 or empty)', () => {
      assert.strictEqual(authService.isIpAllowed('198.51.100.1', []), true);
      assert.strictEqual(authService.isIpAllowed('203.0.113.1', ['0.0.0.0/0']), true);
    });
  });

  describe('3. Role & Granular Permission Evaluation', () => {
    test('OWNER and ADMIN roles possess wildcard permissions', () => {
      const ownerPerms = getPermissionsForRole('OWNER');
      const adminPerms = getPermissionsForRole('ADMIN');

      assert.ok(ownerPerms.includes('users:manage'));
      assert.ok(ownerPerms.includes('api_principals:manage'));
      assert.ok(adminPerms.includes('workspace:manage'));
    });

    test('AUDITOR and VIEWER have strictly read-only permissions', () => {
      const auditorPerms = getPermissionsForRole('AUDITOR');
      const viewerPerms = getPermissionsForRole('VIEWER');

      assert.ok(auditorPerms.includes('audit:read'));
      assert.strictEqual(auditorPerms.includes('users:manage'), false);
      assert.strictEqual(viewerPerms.includes('api_principals:manage'), false);
    });
  });

  describe('4. Human User Authentication & Session Lifecycle', () => {
    test('POST /v1/auth/login succeeds with valid credentials', async () => {
      const email = `operator_${Date.now()}@coffer.local`;
      const password = 'TestOperatorPassword2026!';
      const hash = await passwordService.hashPassword(password);

      testUser = await prisma.user.create({
        data: {
          tenantId: testTenant.id,
          email,
          name: 'Custody Operator',
          passwordHash: hash,
          role: 'ADMIN',
          status: 'ACTIVE',
          memberships: {
            create: {
              workspaceId: testWorkspace.id,
              role: 'ADMIN',
            },
          },
        },
      });

      const res = await fetch(`${baseUrl}/v1/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      assert.strictEqual(res.status, 200);
      authTokens = await res.json();
      assert.ok(authTokens.accessToken, 'Must return JWT access token');
      assert.ok(authTokens.refreshToken, 'Must return session refresh token');
      assert.strictEqual(authTokens.user.email, email);
    });

    test('GET /v1/auth/me returns authenticated identity and permissions', async () => {
      const res = await fetch(`${baseUrl}/v1/auth/me`, {
        headers: { Authorization: `Bearer ${authTokens.accessToken}` },
      });

      assert.strictEqual(res.status, 200);
      const body = await res.json();
      assert.strictEqual(body.user.email, testUser.email);
      assert.ok(Array.isArray(body.user.permissions));
      assert.ok(body.user.permissions.includes('users:manage'));
    });

    test('POST /v1/auth/refresh issues new access token', async () => {
      const res = await fetch(`${baseUrl}/v1/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: authTokens.refreshToken }),
      });

      assert.strictEqual(res.status, 200);
      const data = await res.json();
      assert.ok(data.accessToken);
    });

    test('POST /v1/auth/logout revokes session', async () => {
      const res = await fetch(`${baseUrl}/v1/auth/logout`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: authTokens.refreshToken }),
      });

      assert.strictEqual(res.status, 200);

      // Verify refreshed token is now rejected
      const refreshRes = await fetch(`${baseUrl}/v1/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: authTokens.refreshToken }),
      });
      assert.strictEqual(refreshRes.status, 401);
    });

    test('POST /v1/auth/register creates new organization, workspace, and owner account', async () => {
      const regEmail = `founder_${Date.now()}@apex-custody.com`;
      const res = await fetch(`${baseUrl}/v1/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          organizationName: `Apex Custody ${Date.now()}`,
          workspaceName: 'Primary Treasury',
          name: 'Sarah Founder',
          email: regEmail,
          password: 'MasterPassword2026!',
        }),
      });

      assert.strictEqual(res.status, 201);
      const data = await res.json();
      assert.ok(data.accessToken);
      assert.ok(data.refreshToken);
      assert.strictEqual(data.user.email, regEmail);
      assert.strictEqual(data.user.role, 'OWNER');
      assert.strictEqual(data.workspaces[0].name, 'Primary Treasury');

      // Verify immediate login with newly registered credentials
      const loginRes = await fetch(`${baseUrl}/v1/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: regEmail, password: 'MasterPassword2026!' }),
      });
      assert.strictEqual(loginRes.status, 200);
    });

    test('POST /v1/auth/register rejects duplicate email or weak password', async () => {
      const duplicateRes = await fetch(`${baseUrl}/v1/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          organizationName: 'Duplicate Org',
          email: testUser.email,
          password: 'ValidPassword123!',
        }),
      });
      assert.strictEqual(duplicateRes.status, 400);

      const weakRes = await fetch(`${baseUrl}/v1/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          organizationName: 'Weak Org',
          email: `weak_${Date.now()}@test.com`,
          password: 'short',
        }),
      });
      assert.strictEqual(weakRes.status, 400);
    });
  });

  describe('5. API Principal Lifecycle & One-Time Secret Handling', () => {
    test('POST /v1/api_principals returns plaintext secret ONCE and stores hash', async () => {
      const res = await fetch(`${baseUrl}/v1/api_principals`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authTokens.accessToken}`,
        },
        body: JSON.stringify({
          name: 'Production Gateway Principal',
          role: 'OPERATOR',
          workspaceId: testWorkspace.id,
          allowedIps: ['127.0.0.1', '192.168.1.0/24'],
        }),
      });

      assert.strictEqual(res.status, 201);
      const data = await res.json();
      assert.ok(data.id);
      assert.ok(data.apiKey.startsWith('cpr_key_'));
      assert.ok(data.secret.startsWith('cpr_sec_'), 'Secret must be returned at creation');
      assert.ok(data.warning, 'Warning note must accompany one-time secret');

      createdPrincipalId = data.id;

      // Verify that in the database, secret is NEVER stored in plaintext
      const dbCred = await prisma.apiCredential.findFirst({
        where: { apiPrincipalId: createdPrincipalId },
      });
      assert.ok(dbCred.secretHash);
      assert.notStrictEqual(dbCred.secretHash, data.secret, 'Database must only store cryptographic SHA-256 hash');
    });

    test('GET /v1/api_principals/:id NEVER returns secret', async () => {
      const res = await fetch(`${baseUrl}/v1/api_principals/${createdPrincipalId}`, {
        headers: { Authorization: `Bearer ${authTokens.accessToken}` },
      });

      assert.strictEqual(res.status, 200);
      const data = await res.json();
      assert.strictEqual(data.id, createdPrincipalId);
      assert.strictEqual(data.secret, undefined, 'API response must never leak secret');
      assert.strictEqual(data.secretHash, undefined, 'API response must never leak secretHash');
    });

    test('POST /v1/api_principals/:id/rotate issues new secret and revokes old one', async () => {
      const res = await fetch(`${baseUrl}/v1/api_principals/${createdPrincipalId}/rotate`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${authTokens.accessToken}` },
      });

      assert.strictEqual(res.status, 200);
      const data = await res.json();
      assert.ok(data.secret.startsWith('cpr_sec_'));

      // Verify old credentials are now REVOKED
      const revokedCount = await prisma.apiCredential.count({
        where: { apiPrincipalId: createdPrincipalId, status: 'REVOKED' },
      });
      assert.ok(revokedCount >= 1, 'Previous credential must be revoked');
    });

    test('POST /v1/api_principals/:id/revoke deactivates principal immediately', async () => {
      const res = await fetch(`${baseUrl}/v1/api_principals/${createdPrincipalId}/revoke`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${authTokens.accessToken}` },
      });

      assert.strictEqual(res.status, 200);
      const principal = await prisma.apiPrincipal.findUnique({
        where: { id: createdPrincipalId },
      });
      assert.strictEqual(principal.status, 'REVOKED');
    });
  });

  describe('6. Immutable Audit Trail & Hash-Chain Integrity', () => {
    test('GET /v1/audit_logs returns tenant-scoped events', async () => {
      const res = await fetch(`${baseUrl}/v1/audit_logs?limit=10`, {
        headers: { Authorization: `Bearer ${authTokens.accessToken}` },
      });

      assert.strictEqual(res.status, 200);
      const body = await res.json();
      assert.ok(Array.isArray(body.data));
      assert.ok(body.data.length > 0);
      assert.ok(body.data[0].currentHash, 'Audit event must have SHA-256 currentHash');
    });

    test('GET /v1/audit_logs/verify_chain confirms cryptographic tamper-free status', async () => {
      const res = await fetch(`${baseUrl}/v1/audit_logs/verify_chain`, {
        headers: { Authorization: `Bearer ${authTokens.accessToken}` },
      });

      assert.strictEqual(res.status, 200);
      const report = await res.json();
      assert.strictEqual(report.status, 'VALID');
      assert.strictEqual(report.isTamperFree, true);
    });
  });
});
