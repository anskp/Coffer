/**
 * @file sdk/test/sdk.test.js
 * @description Integration Tests for the Official @coffer/sdk Client.
 */

import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { CofferClient, CofferError } from '../src/index.js';
import { app } from '../../backend/src/app.js';
import { prisma } from '../../backend/src/db.js';
import { authService } from '../../backend/src/services/authService.js';
import { signerGateway } from '../../backend/src/services/signer/signerGateway.js';

describe('Official @coffer/sdk Integration & Verification', () => {
  let server;
  let baseUrl;
  let tenant;
  let adminUser;
  let adminToken;

  before(async () => {
    server = app.listen(0);
    const port = server.address().port;
    baseUrl = `http://127.0.0.1:${port}`;

    tenant = await prisma.tenant.create({
      data: { name: `SDK Test Tenant ${Date.now()}` },
    });

    await prisma.workspace.create({
      data: { tenantId: tenant.id, name: `SDK WS ${Date.now()}` },
    });

    adminUser = await prisma.user.create({
      data: {
        tenantId: tenant.id,
        email: `sdkadmin_${Date.now()}@coffer.io`,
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

  test('SDK 1: Initialization, environment detection & configuration', () => {
    // 1.1 Test key defaults to sandbox
    const testClient = new CofferClient({
      apiKey: 'coff_test_1234567890abcdef',
      baseUrl: 'http://localhost:3000',
    });
    assert.equal(testClient.environment, 'sandbox');

    // 1.2 Live key defaults to production
    const liveClient = new CofferClient({
      apiKey: 'coff_live_1234567890abcdef',
      baseUrl: 'http://localhost:3000',
    });
    assert.equal(liveClient.environment, 'production');

    // 1.3 Missing key throws CofferError
    assert.throws(
      () => new CofferClient({ apiKey: '' }),
      (err) => err instanceof CofferError && err.code === 'INVALID_API_KEY'
    );
  });

  test('SDK 2: Strict Integer Base Units Enforcement', async () => {
    const client = new CofferClient({
      apiKey: 'coff_test_mock',
      baseUrl,
    });

    // Attempting floating-point amount must be rejected by SDK before making HTTP request
    await assert.rejects(
      async () => {
        await client.transfers.create({
          sourceVaultId: 'vault-1',
          destinationAddress: '0x1234567890123456789012345678901234567890',
          amount: '0.5', // FLOAT REJECTED!
          assetId: 'ETH_SEPOLIA',
        });
      },
      (err) => err instanceof CofferError && err.code === 'INVALID_INTEGER_AMOUNT'
    );
  });

  test('SDK 3: Webhook HMAC-SHA256 Signature Verification', () => {
    const client = new CofferClient({
      apiKey: 'coff_test_mock',
      baseUrl,
    });

    const secret = 'webhook_secret_key_999';
    const payload = {
      id: 'evt-123',
      type: 'TRANSACTION_STATUS_UPDATED',
      data: { status: 'COMPLETED' },
    };

    // Calculate valid signature
    const crypto = Buffer.from('');
    const validSig = import('node:crypto').then((c) => {
      return c.createHmac('sha256', secret).update(JSON.stringify(payload)).digest('hex');
    });

    return validSig.then((sig) => {
      // 3.1 Valid signature returns true
      const isValid = client.webhooks.verifySignature(payload, sig, secret);
      assert.equal(isValid, true);

      // 3.2 Tampered signature returns false
      const isTampered = client.webhooks.verifySignature(payload, 'deadbeef'.repeat(8), secret);
      assert.equal(isTampered, false);

      // 3.3 Tampered body returns false
      const isBodyTampered = client.webhooks.verifySignature(
        { ...payload, id: 'hacked-id' },
        sig,
        secret
      );
      assert.equal(isBodyTampered, false);
    });
  });

  test('SDK 4: End-to-End Application Management & Scoped Transacting', async () => {
    // 4.1 Admin client manages developer platform
    const adminClient = new CofferClient({
      apiKey: adminToken, // Admin bearer token accepted
      baseUrl,
    });

    // Create Developer Application
    const appRecord = await adminClient.developer.createApplication({
      name: 'SDK Automated Testing Suite',
      description: 'Used for automated SDK verification',
      environment: 'SANDBOX',
      rateLimitRpm: 600,
    });
    assert(appRecord.id);
    assert.equal(appRecord.name, 'SDK Automated Testing Suite');

    // Generate Scoped API Key for Application
    const keyRecord = await adminClient.developer.generateKey(appRecord.id, {
      name: 'SDK Worker Key',
      scopes: ['wallets:read', 'wallets:write', 'transfers:read', 'transfers:create'],
    });
    assert(keyRecord.apiKey.startsWith('coff_test_'));

    // 4.2 Initialize new CofferClient using the freshly minted scoped developer key
    const devClient = new CofferClient({
      apiKey: keyRecord.apiKey,
      baseUrl,
    });

    // Create Vault Account via SDK
    const vault = await devClient.vaults.create({
      name: 'SDK Provisioned Vault',
      vaultType: 'CLIENT',
    });
    assert(vault.id);
    assert.equal(vault.name, 'SDK Provisioned Vault');

    // Provision SECP256K1 Key and Wallet for ETH_SEPOLIA
    const keyRef = await signerGateway.createKey({
      tenantId: tenant.id,
      curve: 'SECP256K1',
    });

    await prisma.wallet.create({
      data: {
        vaultAccountId: vault.id,
        assetId: 'ETH_SEPOLIA',
        chainKey: 'ETH_SEPOLIA',
        keyReferenceId: keyRef.id,
        status: 'ACTIVE',
        addresses: {
          create: {
            address: '0x3333333333333333333333333333333333333333',
          },
        },
      },
    });

    // Execute Outgoing Transfer via SDK
    const transfer = await devClient.transfers.create({
      sourceVaultId: vault.id,
      destinationAddress: '0x4444444444444444444444444444444444444444',
      amount: '1000000000000000', // 0.001 ETH in wei
      assetId: 'ETH_SEPOLIA',
      note: 'Transacted via official @coffer/sdk',
    });

    assert(transfer.id);
    assert(['QUEUED', 'SUBMITTED', 'PENDING_AUTHORIZATION', 'PENDING_APPROVAL'].includes(transfer.status));

    // Retrieve Transfer status
    const retrievedTx = await devClient.transfers.get(transfer.id);
    assert.equal(retrievedTx.id, transfer.id);

    // Check Developer Telemetry & Metrics via SDK
    const metrics = await adminClient.developer.getMetrics(appRecord.id);
    assert(metrics.totalCalls > 0);
  });
});

