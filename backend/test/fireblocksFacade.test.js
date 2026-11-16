/**
 * @file test/fireblocksFacade.test.js
 * @description Integration tests for Fireblocks API Facade and Idempotency filter.
 */

import { test, describe, before, after } from 'node:test';
import assert from 'node:assert';
import { app } from '../src/app.js';
import { prisma } from '../src/db.js';

describe('Fireblocks API Facade & Console API', () => {
  let server;
  let baseUrl;
  let testVaultId;

  before(async () => {
    await prisma.$connect();
    server = app.listen(0);
    const port = server.address().port;
    baseUrl = `http://127.0.0.1:${port}`;

    // Ensure test vault exists for integration assertions
    const activeTenant = await prisma.tenant.findFirst({ where: { status: 'ACTIVE' } });
    if (activeTenant) {
      const existing = await prisma.vaultAccount.findFirst({ where: { tenantId: activeTenant.id } });
      if (!existing) {
        const ws = await prisma.workspace.findFirst({ where: { tenantId: activeTenant.id } });
        await prisma.vaultAccount.create({
          data: {
            tenantId: activeTenant.id,
            workspaceId: ws?.id,
            name: 'Integration Test Vault',
            vaultType: 'TREASURY',
          },
        });
      }
    }
  });

  after(async () => {
    server.close();
    await prisma.$disconnect();
  });

  test('GET /health returns 200 OK', async () => {
    const res = await fetch(`${baseUrl}/health`);
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.strictEqual(data.status, 'OK');
  });

  test('GET /v1/supported_assets returns list of institutional assets', async () => {
    const res = await fetch(`${baseUrl}/v1/supported_assets`, {
      headers: { 'X-API-Key': 'coffer_api_key_default' },
    });
    assert.strictEqual(res.status, 200);
    const assets = await res.json();
    assert.ok(Array.isArray(assets));
    assert.ok(assets.some((a) => a.id === 'ETH'));
    assert.ok(assets.some((a) => a.id === 'BTC'));
    assert.ok(assets.some((a) => a.id === 'SOL'));
  });

  test('GET /v1/vault/accounts returns seeded vault accounts', async () => {
    const res = await fetch(`${baseUrl}/v1/vault/accounts`, {
      headers: { 'X-API-Key': 'coffer_api_key_default' },
    });
    assert.strictEqual(res.status, 200);
    const vaults = await res.json();
    assert.ok(Array.isArray(vaults));
    assert.ok(vaults.length >= 1);
    testVaultId = vaults[0].id;
  });

  test('POST /v1/vault/accounts creates a new institutional vault', async () => {
    const uniqueName = `Test Vault ${Date.now()}`;
    const res = await fetch(`${baseUrl}/v1/vault/accounts`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-API-Key': 'coffer_api_key_default',
      },
      body: JSON.stringify({
        name: uniqueName,
        customerRefId: 'cust-ref-101',
      }),
    });

    assert.strictEqual(res.status, 201);
    const vault = await res.json();
    assert.strictEqual(vault.name, uniqueName);
    assert.ok(vault.id);
  });

  test('Idempotency: duplicate request with same Idempotency-Key returns cached response', async () => {
    const idempotencyKey = `idem-${Date.now()}-${Math.random()}`;
    const uniqueVaultName = `Idempotent Vault ${Date.now()}`;

    // Request 1
    const res1 = await fetch(`${baseUrl}/v1/vault/accounts`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-API-Key': 'coffer_api_key_default',
        'Idempotency-Key': idempotencyKey,
      },
      body: JSON.stringify({ name: uniqueVaultName }),
    });

    assert.strictEqual(res1.status, 201);
    const vault1 = await res1.json();

    // Request 2 (Duplicate)
    const res2 = await fetch(`${baseUrl}/v1/vault/accounts`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-API-Key': 'coffer_api_key_default',
        'Idempotency-Key': idempotencyKey,
      },
      body: JSON.stringify({ name: uniqueVaultName }),
    });

    assert.strictEqual(res2.status, 201);
    assert.strictEqual(res2.headers.get('x-cache-lookup'), 'HIT-IDEMPOTENT');
    const vault2 = await res2.json();
    assert.strictEqual(vault1.id, vault2.id);
  });

  test('GET /api/console/dashboard returns system metrics and MPC health', async () => {
    const res = await fetch(`${baseUrl}/api/console/dashboard`);
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.ok(data.metrics);
    assert.ok(data.mpcCluster);
    assert.strictEqual(data.mpcCluster.nodesOnline, 3);
  });
});

