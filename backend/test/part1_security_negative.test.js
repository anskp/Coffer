/**
 * @file test/part1_security_negative.test.js
 * @description Comprehensive Security-Negative Test Suite for Part 1:
 * - Cross-Tenant Isolation Boundaries
 * - Deactivated Operator Authentication Denial
 * - Revoked API Principal Denial
 * - Role & Granular Permission Violations (403)
 * - Disallowed IP Allowlist Rejection (403)
 * - Idempotency Payload Conflict (409)
 * - Tampered JWT Token Rejection (401)
 */

import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { app } from '../src/app.js';
import { prisma } from '../src/db.js';
import { passwordService } from '../src/services/passwordService.js';
import { authService } from '../src/services/authService.js';

describe('Part 1: Security Negative & Cross-Tenant Boundary Tests', () => {
  let server;
  let baseUrl;

  // Tenant A entities
  let tenantA;
  let workspaceA;
  let userA;
  let tokenA;

  // Tenant B entities
  let tenantB;
  let workspaceB;
  let userB;
  let tokenB;

  // API Principal with IP allowlist
  let principalWithIpAllowlist;

  before(async () => {
    await prisma.$connect();
    server = app.listen(0);
    const port = server.address().port;
    baseUrl = `http://127.0.0.1:${port}`;

    // 1. Setup Tenant A
    tenantA = await prisma.tenant.create({ data: { name: `Tenant A ${Date.now()}` } });
    workspaceA = await prisma.workspace.create({
      data: { tenantId: tenantA.id, name: 'Workspace A' },
    });
    const hashA = await passwordService.hashPassword('PassA_123456!');
    userA = await prisma.user.create({
      data: {
        tenantId: tenantA.id,
        email: `usera_${Date.now()}@tenanta.com`,
        passwordHash: hashA,
        role: 'ADMIN',
        status: 'ACTIVE',
        memberships: { create: { workspaceId: workspaceA.id, role: 'ADMIN' } },
      },
    });
    const loginA = await authService.login({
      email: userA.email,
      password: 'PassA_123456!',
      workspaceId: workspaceA.id,
    });
    tokenA = loginA.accessToken;

    // 2. Setup Tenant B
    tenantB = await prisma.tenant.create({ data: { name: `Tenant B ${Date.now()}` } });
    workspaceB = await prisma.workspace.create({
      data: { tenantId: tenantB.id, name: 'Workspace B' },
    });
    const hashB = await passwordService.hashPassword('PassB_123456!');
    userB = await prisma.user.create({
      data: {
        tenantId: tenantB.id,
        email: `userb_${Date.now()}@tenantb.com`,
        passwordHash: hashB,
        role: 'OPERATOR',
        status: 'ACTIVE',
        memberships: { create: { workspaceId: workspaceB.id, role: 'OPERATOR' } },
      },
    });
    const loginB = await authService.login({
      email: userB.email,
      password: 'PassB_123456!',
      workspaceId: workspaceB.id,
    });
    tokenB = loginB.accessToken;

    // 3. Setup API Principal for IP allowlist test (only allows 10.99.99.1)
    const apiKey = `cpr_ip_test_${Date.now()}`;
    principalWithIpAllowlist = await prisma.apiPrincipal.create({
      data: {
        tenantId: tenantA.id,
        workspaceId: workspaceA.id,
        name: 'Restricted IP Principal',
        apiKey,
        publicKeyPem: 'MOCK_PEM',
        role: 'OPERATOR',
        status: 'ACTIVE',
        ipEntries: {
          create: [{ ipOrCidr: '10.99.99.1' }],
        },
      },
    });
  });

  after(async () => {
    try {
      if (tenantA) await prisma.tenant.delete({ where: { id: tenantA.id } }).catch(() => {});
      if (tenantB) await prisma.tenant.delete({ where: { id: tenantB.id } }).catch(() => {});
    } catch {}
    server.close();
    await prisma.$disconnect();
  });

  describe('1. Cross-Tenant Isolation Enforcement', () => {
    test('Tenant A cannot read Tenant B workspace details (returns 403 or 404)', async () => {
      const res = await fetch(`${baseUrl}/v1/workspaces/${workspaceB.id}`, {
        headers: { Authorization: `Bearer ${tokenA}` },
      });

      assert.strictEqual(res.status, 403, 'Cross-tenant workspace read must return 403');
      const data = await res.json();
      assert.strictEqual(data.code, 'TENANT_SCOPE_VIOLATION');
    });

    test('Tenant A cannot read Tenant B user profile', async () => {
      const res = await fetch(`${baseUrl}/v1/users/${userB.id}`, {
        headers: { Authorization: `Bearer ${tokenA}` },
      });

      assert.strictEqual(res.status, 403, 'Cross-tenant user read must return 403');
      const data = await res.json();
      assert.strictEqual(data.code, 'TENANT_SCOPE_VIOLATION');
    });

    test('Tenant A cannot mutate Tenant B workspace metadata', async () => {
      const res = await fetch(`${baseUrl}/v1/workspaces/${workspaceB.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenA}`,
        },
        body: JSON.stringify({ name: 'Hacked Name' }),
      });

      assert.strictEqual(res.status, 403, 'Cross-tenant mutation must return 403');
    });
  });

  describe('2. Deactivated Operator Login Denial', () => {
    test('deactivated operator cannot log in (returns 401 UNAUTHENTICATED)', async () => {
      // Deactivate user B
      await prisma.user.update({
        where: { id: userB.id },
        data: { status: 'DEACTIVATED' },
      });

      const res = await fetch(`${baseUrl}/v1/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: userB.email, password: 'PassB_123456!' }),
      });

      assert.strictEqual(res.status, 401, 'Deactivated user login must return 401');
      const body = await res.json();
      assert.strictEqual(body.code, 'UNAUTHENTICATED');
    });

    test('deactivated operator active token is rejected by auth middleware', async () => {
      const res = await fetch(`${baseUrl}/v1/auth/me`, {
        headers: { Authorization: `Bearer ${tokenB}` },
      });

      assert.strictEqual(res.status, 401, 'Deactivated token must be rejected');
    });
  });

  describe('3. Revoked API Principal Denial', () => {
    test('revoked API principal is rejected with 401 UNAUTHENTICATED', async () => {
      const revokedKey = `cpr_revoked_${Date.now()}`;
      await prisma.apiPrincipal.create({
        data: {
          tenantId: tenantA.id,
          name: 'Revoked Machine',
          apiKey: revokedKey,
          publicKeyPem: 'MOCK_PEM',
          status: 'REVOKED',
        },
      });

      const res = await fetch(`${baseUrl}/v1/vault/accounts`, {
        headers: { 'X-API-Key': revokedKey },
      });

      assert.strictEqual(res.status, 401, 'Revoked API principal must return 401');
    });
  });

  describe('4. RBAC Permission Boundaries', () => {
    test('operator lacking users:manage permission cannot create users (returns 403)', async () => {
      // Create a VIEWER user
      const viewerHash = await passwordService.hashPassword('Viewer123!');
      const viewerUser = await prisma.user.create({
        data: {
          tenantId: tenantA.id,
          email: `viewer_${Date.now()}@tenanta.com`,
          passwordHash: viewerHash,
          role: 'VIEWER',
          status: 'ACTIVE',
        },
      });

      const viewerLogin = await authService.login({
        email: viewerUser.email,
        password: 'Viewer123!',
      });

      const res = await fetch(`${baseUrl}/v1/users`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${viewerLogin.accessToken}`,
        },
        body: JSON.stringify({
          email: `unauthorized_${Date.now()}@coffer.local`,
          name: 'Unauthorized',
        }),
      });

      assert.strictEqual(res.status, 403, 'Actor lacking users:manage must be rejected with 403');
      const body = await res.json();
      assert.strictEqual(body.code, 'FORBIDDEN');
    });
  });

  describe('5. IP Allowlist Rejection', () => {
    test('requests from unauthorized IP are blocked with 403 FORBIDDEN', async () => {
      // principalWithIpAllowlist only allows 10.99.99.1; current client IP will be 127.0.0.1 or 192.168.x
      const res = await fetch(`${baseUrl}/v1/vault/accounts`, {
        headers: {
          'X-API-Key': principalWithIpAllowlist.apiKey,
          'x-forwarded-for': '185.220.101.5', // Foreign disallowed IP
        },
      });

      assert.strictEqual(res.status, 403, 'Disallowed IP must return 403');
    });
  });

  describe('6. Idempotency Conflict Detection', () => {
    test('reusing same Idempotency-Key with different payload returns 409 Conflict', async () => {
      const idempotencyKey = `idem_${Date.now()}`;

      // First request
      const res1 = await fetch(`${baseUrl}/v1/vault/accounts`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenA}`,
          'Idempotency-Key': idempotencyKey,
        },
        body: JSON.stringify({ name: 'First Vault Payload' }),
      });
      assert.strictEqual(res1.status, 201);

      // Replay with DIFFERENT payload
      const res2 = await fetch(`${baseUrl}/v1/vault/accounts`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenA}`,
          'Idempotency-Key': idempotencyKey,
        },
        body: JSON.stringify({ name: 'Altered Tampered Vault Payload' }),
      });

      assert.strictEqual(res2.status, 409, 'Reusing key with different body must return 409 Conflict');
      const body = await res2.json();
      assert.strictEqual(body.code, 'IDEMPOTENCY_CONFLICT');
    });
  });

  describe('7. Tampered or Expired Token Rejection', () => {
    test('forged or modified JWT access token returns 401 UNAUTHENTICATED', async () => {
      const tamperedToken = tokenA.substring(0, tokenA.length - 8) + 'abcdefgh';

      const res = await fetch(`${baseUrl}/v1/auth/me`, {
        headers: { Authorization: `Bearer ${tamperedToken}` },
      });

      assert.strictEqual(res.status, 401, 'Tampered token must return 401');
    });
  });
});
