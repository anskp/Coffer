/**
 * @file test/part7_fystack_indexer_integration.test.js
 * @description Integration Tests for Fystack Multi-Chain Indexer Integration,
 * NATS JetStream Event Consumer, Address Synchronization & Deposit Reconciliation.
 */

import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { prisma as cofferDb } from '../src/db.js';
import { fystackClient } from '../src/services/indexer/fystackClient.js';
import { indexerAddressSync } from '../src/services/indexer/indexerAddressSync.js';
import { fystackEventConsumer } from '../src/services/indexer/fystackEventConsumer.js';
import { networkRegistry } from '../src/services/network/networkRegistry.js';

describe('Part 7: Fystack Multi-Chain Indexer Architecture & NATS Event Ingestion', () => {
  let tenant;
  let workspace;
  let vault;
  let testWallet;
  let testAddress;
  let sepoliaNetwork;

  before(async () => {
    await networkRegistry.initialize();
    sepoliaNetwork = await networkRegistry.getNetwork('ethereum-sepolia');

    // 1. Ensure test tenant and workspace
    tenant = await cofferDb.tenant.findFirst();
    if (!tenant) {
      tenant = await cofferDb.tenant.create({
        data: { name: 'Fystack Indexer Test Tenant' },
      });
    }

    workspace = await cofferDb.workspace.findFirst({
      where: { tenantId: tenant.id },
    });
    if (!workspace) {
      workspace = await cofferDb.workspace.create({
        data: { tenantId: tenant.id, name: 'Fystack Workspace' },
      });
    }

    // 2. Create test vault account
    vault = await cofferDb.vaultAccount.create({
      data: {
        tenantId: tenant.id,
        workspaceId: workspace.id,
        name: `Fystack Vault ${Date.now()}`,
      },
    });

    // 3. Create test key and wallet
    const keyRef = await cofferDb.keyReference.create({
      data: {
        curve: 'SECP256K1',
        publicKey: '0x04' + crypto.randomBytes(64).toString('hex'),
        clusterId: 'cluster-mpc-default',
      },
    });

    testWallet = await cofferDb.wallet.create({
      data: {
        vaultAccountId: vault.id,
        keyReferenceId: keyRef.id,
        assetId: `ETH_${Date.now()}`,
        chainKey: 'ETH_SEPOLIA',
        status: 'ACTIVE',
      },
    });

    testAddress = `0x${crypto.randomBytes(20).toString('hex')}`;
    await cofferDb.walletAddress.create({
      data: {
        walletId: testWallet.id,
        networkId: sepoliaNetwork.id,
        address: testAddress,
        changeType: 0,
      },
    });

    // Initialize address sync service
    await indexerAddressSync.initialize();
  });

  after(async () => {
    await indexerAddressSync.close();
    await fystackEventConsumer.stop();
  });

  test('1. Fystack Indexer Health & Status Client verifies live indexing', async () => {
    const isHealthy = await fystackClient.isHealthy();
    assert.strictEqual(typeof isHealthy, 'boolean');

    const status = await fystackClient.getStatus();
    assert.ok(status);
    assert.ok(status.version);
    assert.ok(Array.isArray(status.networks));

    // If indexer is running in WSL2, at least one network should be present
    if (status.networks.length > 0) {
      const ethNet = status.networks[0];
      assert.ok(ethNet.network_id);
      assert.ok(ethNet.health);
      assert.ok(ethNet.indexed_block !== undefined);
    }
  });

  test('2. Address Sync Service provisions wallet addresses to Fystack PostgreSQL repository', async () => {
    const syncResult = await indexerAddressSync.syncAddress({
      address: testAddress,
      networkId: 'ethereum-sepolia',
    });

    assert.ok(syncResult);
    assert.strictEqual(syncResult.address, testAddress);
    assert.strictEqual(syncResult.type, 'evm');
    assert.strictEqual(syncResult.standard, 'native');
    assert.strictEqual(syncResult.synced, true);

    // Verify address appears in monitored addresses query
    const monitored = await indexerAddressSync.listMonitoredAddresses({ limit: 10 });
    assert.ok(Array.isArray(monitored));
    const found = monitored.some((m) => m.address.toLowerCase() === testAddress.toLowerCase());
    assert.ok(found, 'Newly provisioned address must exist in monitored addresses');
  });

  test('3. Address Sync maps multi-chain networks accurately to Fystack types', () => {
    const evm = indexerAddressSync.mapNetworkToType('ethereum-mainnet');
    assert.deepStrictEqual(evm, { type: 'evm', standard: 'native' });

    const btc = indexerAddressSync.mapNetworkToType('bitcoin-testnet');
    assert.deepStrictEqual(btc, { type: 'btc', standard: 'native' });

    const sol = indexerAddressSync.mapNetworkToType('solana-devnet');
    assert.deepStrictEqual(sol, { type: 'sol', standard: 'native' });

    const tron = indexerAddressSync.mapNetworkToType('tron-nile');
    assert.deepStrictEqual(tron, { type: 'tron', standard: 'trc20' });
  });

  test('4. Bloom Filter Defense: Rejects unmonitored address events without crediting deposits', async () => {
    const unmonitoredAddress = `0x${crypto.randomBytes(20).toString('hex')}`;
    const fakeTxHash = `0x${crypto.randomBytes(32).toString('hex')}`;

    const res = await fystackEventConsumer.handleTransactionEvent({
      txHash: fakeTxHash,
      networkId: 'ethereum_sepolia',
      blockNumber: 1000000,
      blockHash: '0xabc123',
      fromAddress: '0x1111111111111111111111111111111111111111',
      toAddress: unmonitoredAddress,
      amount: '5000000000000000000',
      confirmations: 6,
      status: 'confirmed',
      direction: 'in',
    });

    assert.strictEqual(res.status, 'rejected');
    assert.strictEqual(res.reason, 'unmonitored_address_false_positive');

    // Verify no deposit was created in cofferDb
    const deposit = await cofferDb.deposit.findFirst({
      where: { txHash: fakeTxHash },
    });
    assert.strictEqual(deposit, null, 'Unmonitored address must never create a deposit record');
  });

  test('5. Processes valid inbound transfer event into immutable coffer_db Deposit & updates ledger balance', async () => {
    const depositTxHash = `0x${crypto.randomBytes(32).toString('hex')}`;
    const depositAmount = '1000000000000000000'; // 1.0 ETH (wei)

    const res = await fystackEventConsumer.handleTransactionEvent({
      txHash: depositTxHash,
      networkId: 'ethereum_sepolia',
      blockNumber: 1000001,
      blockHash: '0xblock1000001',
      transferIndex: 0,
      fromAddress: '0x9999999999999999999999999999999999999999',
      toAddress: testAddress,
      amount: depositAmount,
      confirmations: 4,
      status: 'confirmed',
      direction: 'in',
    });

    assert.strictEqual(res.status, 'processed');
    assert.strictEqual(res.depositStatus, 'CONFIRMED');
    assert.strictEqual(res.confirmations, 4);

    // Verify deposit in database
    const deposit = await cofferDb.deposit.findFirst({
      where: { txHash: depositTxHash },
    });
    assert.ok(deposit);
    assert.strictEqual(deposit.amount, depositAmount);
    assert.strictEqual(deposit.address, testAddress);
    assert.strictEqual(deposit.status, 'CONFIRMED');
    assert.ok(deposit.confirmedAt);

    // Verify balance snapshot was updated
    const snapshot = await cofferDb.balanceSnapshot.findFirst({
      where: {
        address: testAddress,
        networkId: sepoliaNetwork.id,
      },
    });
    assert.ok(snapshot);
    assert.ok(BigInt(snapshot.totalBalance) >= BigInt(depositAmount));
  });

  test('6. Idempotency: Processing identical transfer event updates confirmations without creating duplicates', async () => {
    const initialDepositsCount = await cofferDb.deposit.count({
      where: { address: testAddress },
    });

    const txHash = `0x${crypto.randomBytes(32).toString('hex')}`;

    // First event with 1 confirmation
    const res1 = await fystackEventConsumer.handleTransactionEvent({
      txHash,
      networkId: 'ethereum_sepolia',
      blockNumber: 1000002,
      blockHash: '0xblock1000002',
      transferIndex: 0,
      fromAddress: '0x8888888888888888888888888888888888888888',
      toAddress: testAddress,
      amount: '500000000000000000',
      confirmations: 1,
      direction: 'in',
    });
    assert.strictEqual(res1.depositStatus, 'CONFIRMING');

    // Duplicate event with 15 confirmations (FINALIZED)
    const res2 = await fystackEventConsumer.handleTransactionEvent({
      txHash,
      networkId: 'ethereum_sepolia',
      blockNumber: 1000002,
      blockHash: '0xblock1000002',
      transferIndex: 0,
      fromAddress: '0x8888888888888888888888888888888888888888',
      toAddress: testAddress,
      amount: '500000000000000000',
      confirmations: 15,
      direction: 'in',
    });
    assert.strictEqual(res2.depositStatus, 'FINALIZED');

    const finalDepositsCount = await cofferDb.deposit.count({
      where: { address: testAddress },
    });
    assert.strictEqual(finalDepositsCount, initialDepositsCount + 1, 'Duplicate event must not insert additional rows');
  });

  test('7. Consumer metrics track processed, matched, and rejected counts accurately', () => {
    const status = fystackEventConsumer.getStatus();
    assert.ok(status);
    assert.ok(status.metrics);
    assert.ok(status.metrics.processedEvents >= 3);
    assert.ok(status.metrics.matchedDeposits >= 2);
    assert.ok(status.metrics.rejectedUnmonitored >= 1);
  });
});
