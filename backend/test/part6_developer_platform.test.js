/**
 * @file test/part6_developer_platform.test.js
 * @description Developer Platform Integration Tests: Applications, Scoped API Keys, Scope Enforcement,
 * Developer Telemetry, Metrics, and Webhook Simulation.
 */

import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { app } from '../src/app.js';
import { prisma } from '../src/db.js';
import { authService } from '../src/services/authService.js';
import { developerService } from '../src/services/developer/developerService.js';
import { signerGateway } from '../src/services/signer/signerGateway.js';

describe('Part 6: Developer Platform, Applications & Scoped API Credentials', () => {
  let server;
  let baseUrl;
  let tenant;
  let workspace;
  let adminUser;
  let adminToken;

  before(async () => {
    server = app.listen(0);
    const port = server.address().port;
    baseUrl = `http://127.0.0.1:${port}`;

    tenant = await prisma.tenant.create({
      data: { name: `DevPlatform Tenant ${Date.now()}` },
    });

    workspace = await prisma.workspace.create({
      data: { tenantId: tenant.id, name: `DevPlatform WS ${Date.now()}` },
    });

    adminUser = await prisma.user.create({
      data: {
        tenantId: tenant.id,
        email: `devadmin_${Date.now()}@platform.com`,
        passwordHash: 'hash',
        role: 'ADMIN',
      },
    });

    adminToken = await authService.generateAccessToken({
      userId: adminUser.id,
      tenantId: tenant.id,
      email: adminUser.email,
      role: adminUser.role,
    });
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  test('Step 1: List supported developer scopes', async () => {
    const res = await fetch(`${baseUrl}/v1/developer/scopes`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });

    assert.equal(res.status, 200);
    const data = await res.json();
    assert(Array.isArray(data.scopes));
    assert(data.scopes.some((s) => s.scope === 'wallets:read'));
    assert(data.scopes.some((s) => s.scope === 'transfers:create'));
    assert(data.scopes.some((s) => s.scope === 'webhooks:manage'));
  });

  test('Step 2: Create Sandbox & Production Developer Applications', async () => {
    // 2.1 Create Sandbox App
    const resSandbox = await fetch(`${baseUrl}/v1/developer/applications`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        name: 'Fintech Mobile App Sandbox',
        description: 'Testing environment for customer mobile wallet',
        environment: 'SANDBOX',
        rateLimitRpm: 300,
      }),
    });

    assert.equal(resSandbox.status, 201);
    const sandboxApp = await resSandbox.json();
    assert.equal(sandboxApp.name, 'Fintech Mobile App Sandbox');
    assert.equal(sandboxApp.environment, 'SANDBOX');
    assert.equal(sandboxApp.status, 'ACTIVE');

    // 2.2 Create Production App
    const resProd = await fetch(`${baseUrl}/v1/developer/applications`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        name: 'Exchange Treasury Worker',
        description: 'Production automated withdrawal pipeline',
        environment: 'PRODUCTION',
        rateLimitRpm: 1200,
      }),
    });

    assert.equal(resProd.status, 201);
    const prodApp = await resProd.json();
    assert.equal(prodApp.environment, 'PRODUCTION');
    assert.equal(prodApp.rateLimitRpm, 1200);

    // 2.3 List Applications
    const resList = await fetch(`${baseUrl}/v1/developer/applications`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(resList.status, 200);
    const apps = await resList.json();
    assert(apps.length >= 2);
  });

  test('Step 3: Generate Scoped Developer API Keys (Sandbox coff_test_ and Prod coff_live_)', async () => {
    // Get apps
    const apps = await developerService.listApplications(tenant.id);
    const sandboxApp = apps.find((a) => a.environment === 'SANDBOX');
    const prodApp = apps.find((a) => a.environment === 'PRODUCTION');

    // 3.1 Generate Sandbox Key with read-only scopes
    const resSandboxKey = await fetch(`${baseUrl}/v1/developer/applications/${sandboxApp.id}/keys`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        name: 'Read Only Test Key',
        scopes: ['wallets:read', 'transfers:read'],
      }),
    });

    assert.equal(resSandboxKey.status, 201);
    const keyData = await resSandboxKey.json();
    assert(keyData.apiKey.startsWith('coff_test_'));
    assert.equal(keyData.prefix, 'coff_test_');
    assert.deepEqual(keyData.scopes, ['wallets:read', 'transfers:read']);

    // Verify plaintext key is NOT stored in DB
    const dbKey = await prisma.developerApiKey.findUnique({ where: { id: keyData.id } });
    assert.equal(dbKey.keyHash.length, 64); // SHA-256 hex string
    assert(!JSON.stringify(dbKey).includes(keyData.apiKey));

    // 3.2 Generate Production Key with write & transfer scopes
    const resProdKey = await fetch(`${baseUrl}/v1/developer/applications/${prodApp.id}/keys`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        name: 'Full Transfer Live Key',
        scopes: ['wallets:read', 'wallets:write', 'transfers:read', 'transfers:create'],
      }),
    });

    assert.equal(resProdKey.status, 201);
    const prodKeyData = await resProdKey.json();
    assert(prodKeyData.apiKey.startsWith('coff_live_'));
    assert.equal(prodKeyData.prefix, 'coff_live_');
  });

  test('Step 4: Scope Authorization & Access Control Enforcement', async () => {
    const apps = await developerService.listApplications(tenant.id);
    const sandboxApp = apps.find((a) => a.environment === 'SANDBOX');

    // 4.1 Generate a key with ONLY 'wallets:read'
    const readOnlyRes = await fetch(`${baseUrl}/v1/developer/applications/${sandboxApp.id}/keys`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        name: 'Strict Read Key',
        scopes: ['wallets:read'],
      }),
    });
    const readOnlyKey = (await readOnlyRes.json()).apiKey;

    // 4.2 Authorized Read Call -> Should succeed 200
    const listRes = await fetch(`${baseUrl}/v1/vault/accounts`, {
      headers: { Authorization: `Bearer ${readOnlyKey}` },
    });
    assert.equal(listRes.status, 200);

    // 4.3 Unauthorized Write Call -> Should fail 403 INSUFFICIENT_SCOPE
    const writeRes = await fetch(`${baseUrl}/v1/vault/accounts`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${readOnlyKey}`,
      },
      body: JSON.stringify({ name: 'Attempted Vault Creation' }),
    });
    assert.equal(writeRes.status, 403);
    const writeErr = await writeRes.json();
    assert.equal(writeErr.error, 'INSUFFICIENT_SCOPE');
    assert.equal(writeErr.requiredScope, 'wallets:write');

    // 4.4 Unauthorized Transfer Submission -> Should fail 403 INSUFFICIENT_SCOPE
    const txRes = await fetch(`${baseUrl}/v1/transactions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${readOnlyKey}`,
      },
      body: JSON.stringify({
        assetId: 'ETH_SEPOLIA',
        source: { type: 'VAULT_ACCOUNT', id: 'fake-vault-id' },
        destination: { type: 'ONE_TIME_ADDRESS', address: '0x71c841838634586326079be8094a1d52033c467a' },
        amount: '1000000000000000',
      }),
    });
    assert.equal(txRes.status, 403);
    const txErr = await txRes.json();
    assert.equal(txErr.error, 'INSUFFICIENT_SCOPE');
    assert.equal(txErr.requiredScope, 'transfers:create');

    // 4.5 Unauthorized Webhook Call -> Should fail 403 INSUFFICIENT_SCOPE
    const hookRes = await fetch(`${baseUrl}/v1/webhooks`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${readOnlyKey}`,
      },
      body: JSON.stringify({ url: 'https://webhook.site/fake' }),
    });
    assert.equal(hookRes.status, 403);
    const hookErr = await hookRes.json();
    assert.equal(hookErr.requiredScope, 'webhooks:manage');
  });

  test('Step 5: Full Transfer Workflow with Scoped Developer Key (EVM Transfer Intent)', async () => {
    const apps = await developerService.listApplications(tenant.id);
    const prodApp = apps.find((a) => a.environment === 'PRODUCTION');

    // 5.1 Generate an API key with wallets:write and transfers:create
    const keyRes = await fetch(`${baseUrl}/v1/developer/applications/${prodApp.id}/keys`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        name: 'Transfer Executor Key',
        scopes: ['wallets:read', 'wallets:write', 'transfers:read', 'transfers:create'],
      }),
    });
    const keyData = await keyRes.json();
    const devKey = keyData.apiKey;

    // 5.2 Create Vault Account using Developer Key
    const vaultRes = await fetch(`${baseUrl}/v1/vault/accounts`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${devKey}`,
      },
      body: JSON.stringify({ name: 'Developer Test Vault' }),
    });
    assert([200, 201].includes(vaultRes.status));
    const vault = await vaultRes.json();

    // 5.3 Provision SECP256K1 Key and Wallet for ETH_TEST5
    const keyRef = await signerGateway.createKey({
      tenantId: tenant.id,
      curve: 'SECP256K1',
    });

    const wallet = await prisma.wallet.create({
      data: {
        vaultAccountId: vault.id,
        assetId: 'ETH_TEST5',
        chainKey: 'ETH_SEPOLIA',
        keyReferenceId: keyRef.id,
        status: 'ACTIVE',
        addresses: {
          create: {
            address: '0x1111111111111111111111111111111111111111',
          },
        },
      },
      include: { addresses: true },
    });

    // 5.4 Submit Transfer Intent using Developer Key
    const transferRes = await fetch(`${baseUrl}/v1/transactions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${devKey}`,
        'x-idempotency-key': `dev-idem-${Date.now()}`,
      },
      body: JSON.stringify({
        assetId: 'ETH_TEST5',
        source: { type: 'VAULT_ACCOUNT', id: vault.id },
        destination: { type: 'ONE_TIME_ADDRESS', address: '0x2222222222222222222222222222222222222222' },
        amount: '5000000000000000', // 0.005 ETH
        note: 'Submitted via Developer API Key',
      }),
    });

    assert([200, 201].includes(transferRes.status));
    const tx = await transferRes.json();
    assert(tx.id);
    assert(['SUBMITTED', 'QUEUED', 'PENDING_AUTHORIZATION', 'PENDING_APPROVAL', 'SIGNED', 'COMPLETED'].includes(tx.status));
  });

  test('Step 6: Developer API Key Revocation and 401 Rejection', async () => {
    const apps = await developerService.listApplications(tenant.id);
    const sandboxApp = apps.find((a) => a.environment === 'SANDBOX');

    // 6.1 Create ephemeral key
    const genRes = await fetch(`${baseUrl}/v1/developer/applications/${sandboxApp.id}/keys`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        name: 'Revoke Me Key',
        scopes: ['wallets:read'],
      }),
    });
    const { id: keyId, apiKey: ephemeralKey } = await genRes.json();

    // 6.2 Initial request succeeds
    const check1 = await fetch(`${baseUrl}/v1/vault/accounts`, {
      headers: { Authorization: `Bearer ${ephemeralKey}` },
    });
    assert.equal(check1.status, 200);

    // 6.3 Revoke the key
    const revokeRes = await fetch(`${baseUrl}/v1/developer/applications/${sandboxApp.id}/keys/${keyId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(revokeRes.status, 200);
    const revokeBody = await revokeRes.json();
    assert.equal(revokeBody.success, true);
    assert.equal(revokeBody.status, 'REVOKED');

    // 6.4 Subsequent request with revoked key fails with 401 UNAUTHORIZED
    const check2 = await fetch(`${baseUrl}/v1/vault/accounts`, {
      headers: { Authorization: `Bearer ${ephemeralKey}` },
    });
    assert.equal(check2.status, 401);
    const errBody = await check2.json();
    assert.equal(errBody.error, 'UNAUTHORIZED');
  });

  test('Step 7: Telemetry, Event Logs & Metrics Reporting', async () => {
    const apps = await developerService.listApplications(tenant.id);
    const sandboxApp = apps.find((a) => a.environment === 'SANDBOX');

    // 7.1 Fetch Application Metrics
    const metricsRes = await fetch(`${baseUrl}/v1/developer/applications/${sandboxApp.id}/metrics`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(metricsRes.status, 200);
    const metrics = await metricsRes.json();

    assert.equal(typeof metrics.totalCalls, 'number');
    assert(metrics.totalCalls > 0);
    assert.equal(typeof metrics.averageDurationMs, 'number');
    assert(Array.isArray(metrics.recentEvents));
    assert(metrics.recentEvents.length > 0);

    // Verify event details
    const firstEvent = metrics.recentEvents[0];
    assert(firstEvent.endpoint);
    assert(firstEvent.method);
    assert(firstEvent.statusCode);
  });

  test('Step 8: Webhook Test Dispatch Simulation Tool', async () => {
    const apps = await developerService.listApplications(tenant.id);
    const prodApp = apps.find((a) => a.environment === 'PRODUCTION');

    // 8.1 Simulate a TRANSACTION_CREATED event dispatch
    const simRes = await fetch(`${baseUrl}/v1/developer/webhooks/test-dispatch`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        applicationId: prodApp.id,
        eventType: 'TRANSACTION_STATUS_UPDATED',
        customPayload: {
          testTxId: 'simulated-tx-999',
          amount: '1000000000000000000',
        },
      }),
    });

    assert.equal(simRes.status, 200);
    const simData = await simRes.json();
    assert.equal(simData.success, true);
    assert.equal(simData.simulatedEvent.type, 'TRANSACTION_STATUS_UPDATED');
    assert(simData.signature);
    assert.equal(simData.signature.length, 64); // HMAC-SHA256 hex string
  });
});
