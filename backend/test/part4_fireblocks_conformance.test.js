/**
 * @file test/part4_fireblocks_conformance.test.js
 * @description Fireblocks API Conformance, Body Hash Verification, Allowlist, and Compatibility Matrix.
 * Implements COFFER Part 4 Section 11 & Section 16 specifications.
 */

import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import * as jose from 'jose';
import { app } from '../src/app.js';
import { prisma } from '../src/db.js';
import { authService } from '../src/services/authService.js';

describe('Part 4: Fireblocks API Conformance & Compatibility Matrix', () => {
  let server;
  let baseUrl;
  let tenant;
  let workspace;
  let apiPrincipal;
  let keyPair;
  let userToken;
  let approverUser;

  before(async () => {
    server = app.listen(0);
    const port = server.address().port;
    baseUrl = `http://127.0.0.1:${port}`;

    tenant = await prisma.tenant.create({ data: { name: `Conformance Tenant ${Date.now()}` } });
    workspace = await prisma.workspace.create({
      data: { tenantId: tenant.id, name: `Conformance WS ${Date.now()}` },
    });

    // Generate RS256 key pair for Fireblocks API client
    keyPair = await jose.generateKeyPair('RS256');
    const publicKeyPem = await jose.exportSPKI(keyPair.publicKey);

    apiPrincipal = await prisma.apiPrincipal.create({
      data: {
        tenantId: tenant.id,
        workspaceId: workspace.id,
        name: 'Fireblocks Conformance Client',
        apiKey: `fb-key-${Date.now()}`,
        publicKeyPem,
        role: 'ADMIN',
      },
    });

    approverUser = await prisma.user.create({
      data: {
        tenantId: tenant.id,
        email: `approver_${Date.now()}@conformance.com`,
        passwordHash: 'hash',
        role: 'ADMIN',
      },
    });

    userToken = await authService.generateAccessToken({
      userId: approverUser.id,
      tenantId: tenant.id,
      workspaceId: workspace.id,
      role: 'ADMIN',
    });
  });

  after(async () => {
    if (server) {
      server.close();
    }
  });

  test('1. Fireblocks JWT auth: verifies RSA-signed JWT and validates bodyHash claim', async () => {
    const postPayload = {
      address: '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045',
      label: 'Vitalik Cold Storage',
      networkId: 'ethereum-mainnet',
    };
    const bodyString = JSON.stringify(postPayload);
    const validBodyHash = crypto.createHash('sha256').update(bodyString).digest('hex');

    const validJwt = await new jose.SignJWT({
      uri: '/v1/whitelist_addresses',
      nonce: crypto.randomUUID(),
      bodyHash: validBodyHash,
    })
      .setProtectedHeader({ alg: 'RS256' })
      .setIssuedAt()
      .setExpirationTime('5m')
      .sign(keyPair.privateKey);

    const res = await fetch(`${baseUrl}/v1/whitelist_addresses`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-API-Key': apiPrincipal.apiKey,
        Authorization: `Bearer ${validJwt}`,
      },
      body: bodyString,
    });

    assert.equal(res.status, 201);
    const body = await res.json();
    assert.equal(body.address, '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045');
    assert.equal(body.label, 'Vitalik Cold Storage');
  });

  test('2. Fireblocks JWT auth: rejects request when bodyHash does not match payload', async () => {
    const originalPayload = {
      address: '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045',
      label: 'Legitimate Request',
    };
    const tamperedPayload = {
      address: '0x000000000000000000000000000000000000dead',
      label: 'Tampered Request',
    };

    // Sign for original payload
    const originalHash = crypto.createHash('sha256').update(JSON.stringify(originalPayload)).digest('hex');
    const jwt = await new jose.SignJWT({
      uri: '/v1/whitelist_addresses',
      nonce: crypto.randomUUID(),
      bodyHash: originalHash,
    })
      .setProtectedHeader({ alg: 'RS256' })
      .setIssuedAt()
      .setExpirationTime('5m')
      .sign(keyPair.privateKey);

    // Send tampered body
    const res = await fetch(`${baseUrl}/v1/whitelist_addresses`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-API-Key': apiPrincipal.apiKey,
        Authorization: `Bearer ${jwt}`,
      },
      body: JSON.stringify(tamperedPayload),
    });

    assert.equal(res.status, 401);
    const err = await res.json();
    assert.match(err.message, /JWT bodyHash claim does not match/);
  });

  test('3. Destination Allowlist lifecycle: create, validate checksum, approve, and list', async () => {
    // 3A: Reject malformed address
    const badRes = await fetch(`${baseUrl}/v1/whitelist_addresses`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userToken}`,
      },
      body: JSON.stringify({
        address: '0xnotanaddress',
        label: 'Invalid',
      }),
    });
    assert.equal(badRes.status, 400);

    // 3B: Create valid entry
    const createRes = await fetch(`${baseUrl}/v1/whitelist_addresses`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userToken}`,
      },
      body: JSON.stringify({
        address: '0x28C6c06298d514Db089934071355E5743bf21d60', // Binance Hot 14 checksummed
        label: 'Binance Exchange Cold',
        networkId: 'ethereum-sepolia',
      }),
    });
    assert.equal(createRes.status, 201);
    const entry = await createRes.json();
    assert.ok(entry.id);
    assert.equal(entry.status, 'PENDING');

    // 3C: Approve entry
    const approveRes = await fetch(`${baseUrl}/v1/whitelist_addresses/${entry.id}/approve`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userToken}`,
      },
    });
    assert.equal(approveRes.status, 200);
    const approved = await approveRes.json();
    assert.equal(approved.status, 'ACTIVE');

    // 3D: List entries
    const listRes = await fetch(`${baseUrl}/v1/whitelist_addresses`, {
      headers: {
        Authorization: `Bearer ${userToken}`,
      },
    });
    assert.equal(listRes.status, 200);
    const list = await listRes.json();
    assert.ok(Array.isArray(list));
    assert.ok(list.some((e) => e.id === entry.id && e.status === 'ACTIVE'));
  });

  test('4. Compatibility Matrix endpoint exposes accurate status and documentation', async () => {
    const res = await fetch(`${baseUrl}/v1/compatibility/matrix`, {
      headers: {
        Authorization: `Bearer ${userToken}`,
      },
    });

    assert.equal(res.status, 200);
    const matrixData = await res.json();

    assert.ok(matrixData.summary);
    assert.equal(matrixData.summary.total, 205);
    assert.ok(matrixData.summary.conformanceTested >= 50);
    assert.ok(matrixData.summary.implemented >= 70);
    assert.ok(matrixData.summary.excluded >= 15);
    assert.ok(Array.isArray(matrixData.routes));
    assert.equal(matrixData.routes.length, 205);

    // Verify critical routes exist with correct truthful classification
    const txCancel = matrixData.routes.find((r) => r.path === '/v1/transactions/{txId}/cancel');
    assert.ok(txCancel);
    assert.equal(txCancel.status, 'CONFORMANCE_TESTED');

    const internalWallets = matrixData.routes.find((r) => r.path === '/v1/internal_wallets');
    assert.ok(internalWallets);
    assert.equal(internalWallets.status, 'CONFORMANCE_TESTED');

    const nftRoute = matrixData.routes.find((r) => r.path.includes('/nfts'));
    if (nftRoute) {
      assert.equal(nftRoute.status, 'EXCLUDED');
    }
  });
});
