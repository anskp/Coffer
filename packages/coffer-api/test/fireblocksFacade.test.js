/**
 * @file fireblocksFacade.test.js
 * @description Comprehensive test suite for COFFER Fireblocks API compatibility facade.
 */

import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';

import { createApp } from '../src/app.js';
import { MockSignerAdapter } from '@coffer/signer-gateway';

describe('COFFER Fireblocks Facade Conformance Tests', () => {
  let server;
  let baseUrl;
  let signerProvider;

  before(async () => {
    process.env.DEV_AUTH_BYPASS = 'true';
    signerProvider = new MockSignerAdapter();
    const app = createApp({
      prismaClient: null, // test with in-memory fallback
      signerProvider,
    });

    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, resolve));
    const port = server.address().port;
    baseUrl = `http://127.0.0.1:${port}`;
  });

  after(() => {
    if (server) {
      server.close();
    }
  });

  test('1. GET /health - Service liveness and version check', async () => {
    const res = await fetch(`${baseUrl}/health`);
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.status, 'UP');
    assert.equal(data.product, 'COFFER Digital Asset Custody Platform');
    assert.equal(data.version, '0.5.0');
  });

  test('2. POST /vault/accounts - Create a vault account', async () => {
    const payload = {
      name: 'Treasury Operations Vault',
      hiddenOnUI: false,
      autoFuel: true,
      customerRefId: 'cust_treasury_001',
    };

    const res = await fetch(`${baseUrl}/vault/accounts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    assert.equal(res.status, 201);
    const data = await res.json();
    assert.ok(data.id, 'Should generate a vault ID');
    assert.equal(data.name, 'Treasury Operations Vault');
    assert.equal(data.hiddenOnUI, false);
    assert.equal(data.autoFuel, true);
    assert.equal(data.customerRefId, 'cust_treasury_001');
    assert.ok(Array.isArray(data.assets));
  });

  test('3. POST /vault/accounts/:id/:assetId - Create wallet via MPC ceremony', async () => {
    const vaultId = 'vault_test_01';
    const res = await fetch(`${baseUrl}/vault/accounts/${vaultId}/ETH`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    });

    assert.equal(res.status, 201);
    const data = await res.json();
    assert.equal(data.id, 'ETH');
    assert.ok(data.address.startsWith('0x'), 'Address should start with 0x');
    assert.equal(data.balance, '0');
    assert.equal(data.available, '0');
  });

  test('4. POST /transactions - Create transaction intent', async () => {
    const payload = {
      assetId: 'ETH',
      source: { type: 'VAULT_ACCOUNT', id: 'vault_test_01' },
      destination: {
        type: 'ONE_TIME_ADDRESS',
        oneTimeAddress: { address: '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045' },
      },
      amount: '100000000000000000', // 0.1 ETH in wei
      feeLevel: 'MEDIUM',
      note: 'Treasury disbursement test',
    };

    const res = await fetch(`${baseUrl}/transactions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    assert.equal(res.status, 201);
    const data = await res.json();
    assert.ok(data.id, 'Should return transaction ID');
    assert.equal(data.status, 'SUBMITTED');
  });

  test('5. GET /transactions/validate_address/:assetId/:address - Address validation', async () => {
    const validRes = await fetch(`${baseUrl}/transactions/validate_address/ETH/0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045`);
    const validData = await validRes.json();
    assert.equal(validData.isValid, true);

    const invalidRes = await fetch(`${baseUrl}/transactions/validate_address/ETH/0xinvalidaddress`);
    const invalidData = await invalidRes.json();
    assert.equal(invalidData.isValid, false);
  });

  test('6. POST /transactions/:txId/cancel - Cancel transaction', async () => {
    const res = await fetch(`${baseUrl}/transactions/tx_test_01/cancel`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.success, true);
  });

  test('7. GET /supported_assets - List platform assets', async () => {
    const res = await fetch(`${baseUrl}/supported_assets`);
    assert.equal(res.status, 200);
    const assets = await res.json();
    assert.ok(Array.isArray(assets));
    const ethAsset = assets.find((a) => a.id === 'ETH');
    assert.ok(ethAsset, 'ETH should be present');
    assert.equal(ethAsset.decimals, 18);
  });

  test('8. GET /tap/active_policy - Query active Transaction Authorization Policy', async () => {
    const res = await fetch(`${baseUrl}/tap/active_policy`);
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.ok(data.policy);
    assert.equal(data.policy.status, 'ACTIVE');
  });

  test('9. POST /webhooks/resend - Webhook resend triggers', async () => {
    const res = await fetch(`${baseUrl}/webhooks/resend`, { method: 'POST' });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.success, true);
  });
});
