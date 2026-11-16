/**
 * @file test/part2_mpc_eoa_custody.test.js
 * @description End-to-end integration tests for COFFER Part 2:
 * - Logical Vault Account creation boundary (no implicit keys or contracts)
 * - Explicit EOA MPC Wallet creation, DKG, and EVM address derivation
 * - Signer Gateway threshold signing & independent post-sign cryptographic verification
 * - External counterparty address allowlist & multi-chain validation
 * - MPC Cluster & participant operator APIs
 */

import { test, describe, before, after } from 'node:test';
import assert from 'node:assert';
import { app } from '../src/app.js';
import { prisma } from '../src/db.js';
import { signerGateway } from '../src/services/signer/signerGateway.js';
import { grantValidator } from '../src/services/signer/grantValidator.js';
import { setSignerProvider } from '../src/services/signer/providerFactory.js';
import { MockSignerProvider } from '../src/services/signer/MockSignerProvider.js';

describe('Part 2: MPC EOA Custody & Signer Gateway E2E Tests', () => {
  let server;
  let baseUrl;
  let createdVaultId;
  let createdWallet;
  const authHeaders = {
    'X-API-Key': 'coffer_api_key_default',
    'Content-Type': 'application/json',
  };

  before(async () => {
    // Ensure isolated mock signer provider is used for deterministic automated test execution
    setSignerProvider(new MockSignerProvider());
    await prisma.$connect();
    server = app.listen(0);
    const port = server.address().port;
    baseUrl = `http://127.0.0.1:${port}`;
  });

  after(async () => {
    server.close();
    await prisma.$disconnect();
  });

  test('1. Logical Vault Account: creating vault account does NOT generate keys or addresses', async () => {
    const vaultName = `Custody Isolation Vault ${Date.now()}`;
    const res = await fetch(`${baseUrl}/v1/vault/accounts`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        name: vaultName,
        hiddenOnUI: false,
        customerRefId: 'cust-ref-test-01',
      }),
    });

    assert.strictEqual(res.status, 201);
    const vault = await res.json();
    assert.ok(vault.id);
    assert.strictEqual(vault.name, vaultName);
    assert.strictEqual(vault.assets.length, 0, 'New logical vault account MUST NOT contain assets/wallets');

    // Verify in database directly that no keys or addresses were generated
    const dbAddresses = await prisma.walletAddress.findMany({
      where: { wallet: { vaultAccountId: vault.id } },
    });
    assert.strictEqual(dbAddresses.length, 0, 'No wallet addresses must exist in DB for fresh vault');

    createdVaultId = vault.id;
  });

  test('2. Explicit EOA MPC Wallet: provisions distributed key and derives EVM address', async () => {
    assert.ok(createdVaultId, 'Requires created vault');

    const res = await fetch(`${baseUrl}/v1/vault/accounts/${createdVaultId}/wallets`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ assetId: 'ETH' }),
    });

    assert.strictEqual(res.status, 201);
    createdWallet = await res.json();

    assert.strictEqual(createdWallet.id, 'ETH');
    assert.ok(createdWallet.address, 'Derived deposit address must exist');
    assert.ok(createdWallet.address.startsWith('0x'), 'EVM address must start with 0x');
    assert.strictEqual(createdWallet.address.length, 42, 'EVM address must be 42 characters');

    // Verify idempotency / duplicate asset creation returns existing wallet
    const dupRes = await fetch(`${baseUrl}/v1/vault/accounts/${createdVaultId}/wallets`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ assetId: 'ETH' }),
    });
    assert.strictEqual(dupRes.status, 201);
    const dupWallet = await dupRes.json();
    assert.strictEqual(dupWallet.address, createdWallet.address, 'Should return same derived address');
  });

  test('3. Signer Gateway: authorizes signing with grant and cryptographically verifies signature', async () => {
    // 1. Generate key through signer gateway
    const key = await signerGateway.createKey({
      tenantId: 'default-tenant-01',
      curve: 'SECP256K1',
    });
    assert.ok(key.id);
    assert.strictEqual(key.curve, 'SECP256K1');

    const testDigest = '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef';

    // 2. Generate transaction-bound authorization grant
    const grant = await grantValidator.createGrant({
      cofferKeyId: key.id,
      mpciumKeyId: key.mpcKeyId,
      signingDigest: testDigest,
      signingAlgorithm: 'ECDSA_SECP256K1',
      approvalReference: 'test-approval-e2e',
      ttlMs: 60000,
    });

    // 3. Request signing via signer gateway
    const signResult = await signerGateway.signDigest({
      grantToken: grant.rawToken,
      digest: testDigest,
      keyId: key.id,
    });

    assert.ok(signResult.r.startsWith('0x'));
    assert.ok(signResult.s.startsWith('0x'));
    assert.ok(signResult.v === 27 || signResult.v === 28);
    assert.strictEqual(signResult.verified, true);
    assert.strictEqual(signResult.keyReferenceId, key.id);
  });

  test('4. External Counterparty Address Whitelisting & Multi-chain Validation', async () => {
    // 1. Create external wallet
    const createRes = await fetch(`${baseUrl}/v1/external_wallets`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ name: 'Wintermute OTC Desk' }),
    });
    assert.strictEqual(createRes.status, 201);
    const extWallet = await createRes.json();
    assert.ok(extWallet.id);

    // 2. Add valid EVM address -> 201 Created
    const validEvmRes = await fetch(`${baseUrl}/v1/external_wallets/${extWallet.id}/assets`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        assetId: 'ETH',
        address: '0x1111111254fb6c44bac0bed2854e76f90643097d',
      }),
    });
    assert.strictEqual(validEvmRes.status, 201);
    const evmAsset = await validEvmRes.json();
    assert.strictEqual(evmAsset.status, 'APPROVED');

    // 3. Add invalid EVM address -> 400 Bad Request
    const invalidEvmRes = await fetch(`${baseUrl}/v1/external_wallets/${extWallet.id}/assets`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        assetId: 'ETH',
        address: '0xinvalid-short-address',
      }),
    });
    assert.strictEqual(invalidEvmRes.status, 400);

    // 4. Add valid Bitcoin address -> 201 Created
    const validBtcRes = await fetch(`${baseUrl}/v1/external_wallets/${extWallet.id}/assets`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        assetId: 'BTC',
        address: 'bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq',
      }),
    });
    assert.strictEqual(validBtcRes.status, 201);

    // 5. Query external wallets list
    const listRes = await fetch(`${baseUrl}/v1/external_wallets`, {
      headers: authHeaders,
    });
    assert.strictEqual(listRes.status, 200);
    const list = await listRes.json();
    assert.ok(list.some((w) => w.id === extWallet.id));
  });

  test('5. MPC Cluster & Node Telemetry Operator APIs', async () => {
    // 1. GET /v1/mpc/cluster
    const clusterRes = await fetch(`${baseUrl}/v1/mpc/cluster`, {
      headers: authHeaders,
    });
    assert.strictEqual(clusterRes.status, 200);
    const cluster = await clusterRes.json();
    assert.strictEqual(cluster.status, 'ONLINE');
    assert.strictEqual(cluster.nodesCount, 3);
    assert.strictEqual(cluster.threshold, 2);
    assert.strictEqual(cluster.quorum, '2-of-3');

    // 2. GET /v1/mpc/participants
    const nodesRes = await fetch(`${baseUrl}/v1/mpc/participants`, {
      headers: authHeaders,
    });
    assert.strictEqual(nodesRes.status, 200);
    const nodes = await nodesRes.json();
    assert.ok(Array.isArray(nodes));
    assert.ok(nodes.length >= 3);
    assert.ok(nodes.some((n) => n.nodeId === 'node0'));

    // 3. GET /v1/mpc/keys
    const keysRes = await fetch(`${baseUrl}/v1/mpc/keys`, {
      headers: authHeaders,
    });
    assert.strictEqual(keysRes.status, 200);
    const keys = await keysRes.json();
    assert.ok(Array.isArray(keys));
    assert.ok(keys.length >= 1);

    // Verify NO private key material is present in response
    const firstKey = keys[0];
    assert.ok(firstKey.publicKey);
    assert.strictEqual(firstKey.privateKey, undefined);
    assert.strictEqual(firstKey.shares, undefined);
    assert.strictEqual(firstKey.secret, undefined);

    // 4. POST /v1/mpc/keys/:id/retire
    const retireRes = await fetch(`${baseUrl}/v1/mpc/keys/${firstKey.id}/retire`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ reason: 'Compliance audit rotation' }),
    });
    assert.strictEqual(retireRes.status, 200);
    const retiredKey = await retireRes.json();
    assert.strictEqual(retiredKey.status, 'RETIRED');
  });
});

