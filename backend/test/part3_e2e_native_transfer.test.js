/**
 * @file test/part3_e2e_native_transfer.test.js
 * @description End-to-End Native Transfer Lifecycle & Verification Test on Ethereum Sepolia.
 * COFFER Part 3 Section 1, 9, 10, 12, 13, 18.5, 20:
 * - EOA MPC wallet setup
 * - Immutable transfer intent creation & idempotency check
 * - Preflight validation and live fee quote
 * - Nonce reservation
 * - Authorization Grant creation & Signer Gateway threshold signing
 * - Post-sign cryptographic verification & address recovery
 * - Raw broadcast & local hash matching
 * - Immutable state transitions & outbox events
 */

import { test, describe, before } from 'node:test';
import assert from 'node:assert/strict';
import { prisma } from '../src/db.js';
import { networkRegistry } from '../src/services/network/networkRegistry.js';
import { transactionService } from '../src/services/transactions/transactionService.js';
import { signerGateway } from '../src/services/signer/signerGateway.js';

describe('Part 3: End-to-End Native EVM Transfer Lifecycle', () => {
  let tenant;
  let vault;
  let wallet;
  let sepoliaNetwork;
  let senderAddress;
  const recipientAddress = '0x71c841838634586326079be8094a1d52033c467a';

  before(async () => {
    await networkRegistry.initialize();
    sepoliaNetwork = await networkRegistry.getNetwork('ethereum-sepolia');

    tenant = await prisma.tenant.findFirst();
    if (!tenant) {
      tenant = await prisma.tenant.create({ data: { name: 'E2E Transfer Tenant' } });
    }

    let workspace = await prisma.workspace.findFirst({
      where: { tenantId: tenant.id },
    });
    if (!workspace) {
      workspace = await prisma.workspace.create({
        data: { tenantId: tenant.id, name: 'E2E Workspace' },
      });
    }

    vault = await prisma.vaultAccount.create({
      data: {
        tenantId: tenant.id,
        workspaceId: workspace.id,
        name: `E2E Vault ${Date.now()}`,
      },
    });

    // Create MPC key reference via Signer Gateway
    const key = await signerGateway.createKey({
      tenantId: tenant.id,
      curve: 'SECP256K1',
    });

    wallet = await prisma.wallet.create({
      data: {
        vaultAccountId: vault.id,
        assetId: 'ETH_TEST',
        chainKey: 'ETH_TEST',
        keyReferenceId: key.id,
        status: 'ACTIVE',
      },
    });

    const { evmAdapter } = await import('../src/services/evm/evmAdapter.js');
    const derivedAddr = evmAdapter.deriveAddress(key.publicKey);

    // Create deposit address for wallet
    const addr = await prisma.walletAddress.create({
      data: {
        walletId: wallet.id,
        networkId: sepoliaNetwork.id,
        address: derivedAddr,
      },
    });

    senderAddress = addr.address;

    // Seed initial balance in BalanceSnapshot & Deposit
    await prisma.deposit.create({
      data: {
        tenantId: tenant.id,
        vaultAccountId: vault.id,
        walletId: wallet.id,
        networkId: sepoliaNetwork.id,
        assetId: 'ETH',
        address: senderAddress,
        txHash: `0xseeddeposit${Date.now()}`.padEnd(66, '0'),
        amount: '10000000000000000000', // 10 ETH in wei
        blockNumber: 1000000n,
        blockHash: '0x' + 'a'.repeat(64),
        fromAddress: '0x1111111111111111111111111111111111111111',
        confirmations: 12,
        status: 'CONFIRMED',
      },
    });

    await prisma.balanceSnapshot.create({
      data: {
        networkId: sepoliaNetwork.id,
        walletId: wallet.id,
        address: senderAddress,
        assetId: 'ETH',
        totalBalance: '10000000000000000000',
        spendableBalance: '10000000000000000000',
        pendingSpend: '0',
        blockNumber: 1000000n,
        freshness: 'FRESH',
      },
    });
  });

  test('1. Creates immutable native transfer intent with idempotency key', async () => {
    const idempotencyKey = `idemp-${Date.now()}`;
    const amountWei = '500000000000000000'; // 0.5 ETH in wei

    const intent = await transactionService.createIntent({
      tenantId: tenant.id,
      vaultAccountId: vault.id,
      sourceWalletId: wallet.id,
      destinationAddress: recipientAddress,
      amount: amountWei,
      networkId: sepoliaNetwork.id,
      idempotencyKey,
    });

    assert.ok(intent.id);
    assert.equal(intent.status, 'CREATED');
    assert.equal(intent.destinationAddress.toLowerCase(), recipientAddress.toLowerCase());
    assert.equal(intent.amount, amountWei);

    // Idempotency: submitting same idempotency key returns exact same intent
    const duplicate = await transactionService.createIntent({
      tenantId: tenant.id,
      vaultAccountId: vault.id,
      sourceWalletId: wallet.id,
      destinationAddress: recipientAddress,
      amount: amountWei,
      networkId: sepoliaNetwork.id,
      idempotencyKey,
    });

    assert.equal(duplicate.id, intent.id, 'Idempotency returns existing intent');
  });

  test('2. Runs preflight checks and confirms readiness', async () => {
    const intent = await transactionService.createIntent({
      tenantId: tenant.id,
      vaultAccountId: vault.id,
      sourceWalletId: wallet.id,
      destinationAddress: recipientAddress,
      amount: '100000000000000000', // 0.1 ETH
      networkId: sepoliaNetwork.id,
      idempotencyKey: `preflight-${Date.now()}`,
    });

    const preflight = await transactionService.runPreflight(intent.id);
    assert.equal(preflight.passed, true);
    assert.ok(BigInt(preflight.spendableBalanceWei) >= BigInt(intent.amount));
    assert.equal(preflight.destinationAddress.toLowerCase(), recipientAddress.toLowerCase());
  });

  test('3. Fetches live fee quote and enforces ceiling', async () => {
    const intent = await transactionService.createIntent({
      tenantId: tenant.id,
      vaultAccountId: vault.id,
      sourceWalletId: wallet.id,
      destinationAddress: recipientAddress,
      amount: '200000000000000000', // 0.2 ETH
      networkId: sepoliaNetwork.id,
      idempotencyKey: `feequote-${Date.now()}`,
    });

    const feeQuote = await transactionService.getFeeQuote(intent.id, 2);
    assert.ok(feeQuote.quoteId);
    assert.equal(feeQuote.txType, 2);
    assert.equal(feeQuote.gasLimit, '21000');
    assert.ok(BigInt(feeQuote.maxFeeWei) > 0n);
    assert.ok(new Date(feeQuote.expiresAt) > new Date());
  });

  test('4. Submits native transfer through Signer Gateway MPC signing and broadcast', async () => {
    const intent = await transactionService.createIntent({
      tenantId: tenant.id,
      vaultAccountId: vault.id,
      sourceWalletId: wallet.id,
      destinationAddress: recipientAddress,
      amount: '300000000000000000', // 0.3 ETH
      networkId: sepoliaNetwork.id,
      idempotencyKey: `submit-${Date.now()}`,
    });

    // Execute submit
    const submission = await transactionService.submitTransaction(intent.id);

    assert.equal(submission.intentId, intent.id);
    assert.ok(submission.txHash);
    assert.ok(/^0x[a-f0-9]{64}$/i.test(submission.txHash), 'Must produce valid 32-byte transaction hash');
    assert.equal(submission.status, 'SUBMITTED');
    assert.ok(submission.nonce !== undefined);

    // Verify database state
    const updatedIntent = await prisma.transactionIntent.findUnique({
      where: { id: intent.id },
    });
    assert.equal(updatedIntent.status, 'SUBMITTED');
    assert.equal(updatedIntent.txHash, submission.txHash);
    assert.ok(updatedIntent.signingDigest);
    assert.ok(updatedIntent.authorizationGrantToken);

    // Verify immutable state transitions recorded in DB
    const transitions = await prisma.transactionStateTransition.findMany({
      where: { intentId: intent.id },
      orderBy: { createdAt: 'asc' },
    });

    const statuses = transitions.map((t) => t.toStatus);
    assert.ok(statuses.includes('QUEUED'));
    assert.ok(statuses.includes('SIGNING'));
    assert.ok(statuses.includes('SIGNED'));
    assert.ok(statuses.includes('BROADCASTING'));
    assert.ok(statuses.includes('SUBMITTED'));

    // Verify outbox events dispatched
    const outboxEvents = await prisma.outboxEvent.findMany({
      where: { tenantId: tenant.id },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });
    const intentEvents = outboxEvents.filter((e) => {
      const p = typeof e.payload === 'string' ? JSON.parse(e.payload) : e.payload;
      return p && (p.intentId === intent.id || p.id === intent.id);
    });
    assert.ok(intentEvents.length >= 1, 'Must have recorded outbox events');
  });
});
