/**
 * @file test/part5_multichain_wallet.test.js
 * @description Comprehensive test suite for Part 5 Unified Multi-Chain Wallet & Key Associations.
 * Tests multiple key associations (SECP256K1 & ED25519) on one logical wallet,
 * address derivation across 5 chain families, cross-curve isolation,
 * and end-to-end multi-chain transaction dispatching in transactionService.
 */

import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { prisma } from '../src/db.js';
import { networkRegistry } from '../src/services/network/networkRegistry.js';
import { multiChainWalletService, IncompatibleKeyCurveError } from '../src/services/wallets/multiChainWalletService.js';
import { transactionService, TX_STATUS } from '../src/services/transactions/transactionService.js';
import { signerGateway } from '../src/services/signer/signerGateway.js';

describe('Part 5: Unified Multi-Chain Wallet & Key Associations', () => {
  let tenant;
  let vault;
  let secp256k1Key;
  let ed25519Key;
  let wallet;

  before(async () => {
    await networkRegistry.initialize();

    tenant = await prisma.tenant.create({
      data: { name: 'Part 5 Tenant ' + Date.now() },
    });

    let workspace = await prisma.workspace.findFirst({
      where: { tenantId: tenant.id },
    });
    if (!workspace) {
      workspace = await prisma.workspace.create({
        data: { tenantId: tenant.id, name: 'Part 5 Workspace' },
      });
    }

    // Create institutional vault
    vault = await prisma.vaultAccount.create({
      data: {
        tenantId: tenant.id,
        workspaceId: workspace.id,
        name: 'Part 5 Multi-Chain Treasury ' + Date.now(),
      },
    });

    // Create SECP256K1 KeyReference via Signer Gateway
    secp256k1Key = await signerGateway.createKey({
      tenantId: tenant.id,
      curve: 'SECP256K1',
    });

    // Create ED25519 KeyReference via Signer Gateway
    ed25519Key = await signerGateway.createKey({
      tenantId: tenant.id,
      curve: 'ED25519',
    });

    // Create logical wallet initially linked to primary SECP256K1 key
    wallet = await prisma.wallet.create({
      data: {
        vaultAccountId: vault.id,
        assetId: 'ETH_SEPOLIA',
        chainKey: 'ethereum-sepolia',
        keyReferenceId: secp256k1Key.id,
        status: 'ACTIVE',
      },
    });
  });

  after(async () => {
    if (wallet) {
      await prisma.transactionStateTransition.deleteMany({
        where: { intent: { vaultAccountId: vault.id } },
      }).catch(() => {});
      await prisma.transactionIntent.deleteMany({
        where: { vaultAccountId: vault.id },
      }).catch(() => {});
      await prisma.bitcoinUtxo.deleteMany({
        where: { addressRecord: { walletId: wallet.id } },
      }).catch(() => {});
      await prisma.walletAddress.deleteMany({
        where: { walletId: wallet.id },
      }).catch(() => {});
      await prisma.walletKeyAssociation.deleteMany({
        where: { walletId: wallet.id },
      }).catch(() => {});
      await prisma.wallet.deleteMany({
        where: { vaultAccountId: vault.id },
      }).catch(() => {});
    }
    if (vault) {
      await prisma.vaultAccount.deleteMany({
        where: { id: vault.id },
      }).catch(() => {});
    }
    if (secp256k1Key) {
      await prisma.keyReference.deleteMany({
        where: { id: secp256k1Key.id },
      }).catch(() => {});
    }
    if (ed25519Key) {
      await prisma.keyReference.deleteMany({
        where: { id: ed25519Key.id },
      }).catch(() => {});
    }
  });

  test('1. Associates SECP256K1 and ED25519 key references with the same logical wallet', async () => {
    const assocSecp = await multiChainWalletService.associateKeyWithWallet({
      walletId: wallet.id,
      keyReferenceId: secp256k1Key.id,
      curve: 'SECP256K1',
      algorithm: 'ECDSA_SECP256K1',
      purpose: 'TRANSFER',
    });
    assert.equal(assocSecp.curve, 'SECP256K1');
    assert.equal(assocSecp.status, 'ACTIVE');

    const assocEd = await multiChainWalletService.associateKeyWithWallet({
      walletId: wallet.id,
      keyReferenceId: ed25519Key.id,
      curve: 'ED25519',
      algorithm: 'ED25519',
      purpose: 'TRANSFER',
    });
    assert.equal(assocEd.curve, 'ED25519');
    assert.equal(assocEd.status, 'ACTIVE');
  });

  test('2. Derives and binds chain-specific addresses across EVM, Bitcoin, Solana, and TRON', async () => {
    // EVM: Sepolia
    const ethSepolia = await multiChainWalletService.deriveAndBindAddress({
      walletId: wallet.id,
      networkCode: 'ethereum-sepolia',
    });
    assert.match(ethSepolia.derivedAddress || ethSepolia.address, /^0x[a-fA-F0-9]{40}$/);

    // EVM: BNB Testnet
    const bnbTestnet = await multiChainWalletService.deriveAndBindAddress({
      walletId: wallet.id,
      networkCode: 'bnb-testnet',
    });
    assert.match(bnbTestnet.derivedAddress || bnbTestnet.address, /^0x[a-fA-F0-9]{40}$/);

    // Bitcoin: Testnet (P2WPKH Bech32)
    const btcTestnet = await multiChainWalletService.deriveAndBindAddress({
      walletId: wallet.id,
      networkCode: 'bitcoin-testnet',
    });
    assert.match(btcTestnet.derivedAddress || btcTestnet.address, /^tb1q[0-9a-z]{38,58}$/);

    // Solana: Devnet (Base58)
    const solDevnet = await multiChainWalletService.deriveAndBindAddress({
      walletId: wallet.id,
      networkCode: 'solana-devnet',
    });
    assert.match(solDevnet.derivedAddress || solDevnet.address, /^[1-9A-HJ-NP-Za-km-z]{32,44}$/);

    // TRON: Nile (Base58Check)
    const tronNile = await multiChainWalletService.deriveAndBindAddress({
      walletId: wallet.id,
      networkCode: 'tron-nile',
    });
    assert.match(tronNile.derivedAddress || tronNile.address, /^T[1-9A-HJ-NP-Za-km-z]{33}$/);
  });

  test('3. Enforces cross-curve isolation: rejects SECP256K1 key for Solana', async () => {
    // Create wallet with ONLY secp256k1 key (no ED25519 association)
    const secpOnlyWallet = await prisma.wallet.create({
      data: {
        vaultAccountId: vault.id,
        assetId: 'ETH_SEPOLIA_ISOLATION_TEST',
        chainKey: 'ethereum-sepolia',
        keyReferenceId: secp256k1Key.id,
        status: 'ACTIVE',
      },
    });

    await assert.rejects(
      async () => {
        await multiChainWalletService.deriveAndBindAddress({
          walletId: secpOnlyWallet.id,
          networkCode: 'solana-devnet',
        });
      },
      (err) => err instanceof IncompatibleKeyCurveError || err.message.includes('Key curve mismatch')
    );

    await prisma.wallet.delete({ where: { id: secpOnlyWallet.id } });
  });

  test('4. End-to-end Solana native SOL transfer: intent -> preflight -> grant -> sign -> broadcast', async () => {
    const solDest = '9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM';

    const intent = await transactionService.createIntent({
      tenantId: tenant.id,
      vaultAccountId: vault.id,
      sourceWalletId: wallet.id,
      destinationAddress: solDest,
      amount: '500000000', // 0.5 SOL in lamports
      networkId: 'solana-devnet',
      idempotencyKey: 'idem-sol-test-' + Date.now(),
    });

    assert.equal(intent.status, TX_STATUS.CREATED);
    assert.equal(intent.destinationAddress, solDest);

    const submission = await transactionService.processAndSubmit(intent.id);
    assert.equal(submission.status, TX_STATUS.SUBMITTED);
    assert.ok(submission.txHash);
    assert.equal(submission.network, 'solana-devnet');
  });

  test('5. End-to-end TRON native TRX transfer: intent -> preflight -> grant -> sign -> broadcast', async () => {
    const tronDest = 'TRkokKcWQjyz8mnLGUegyK7TaWXsfYcqiD';

    const intent = await transactionService.createIntent({
      tenantId: tenant.id,
      vaultAccountId: vault.id,
      sourceWalletId: wallet.id,
      destinationAddress: tronDest,
      amount: '2000000', // 2 TRX in SUN
      networkId: 'tron-nile',
      idempotencyKey: 'idem-tron-test-' + Date.now(),
    });

    assert.equal(intent.status, TX_STATUS.CREATED);
    assert.equal(intent.destinationAddress, tronDest);

    const submission = await transactionService.processAndSubmit(intent.id);
    assert.equal(submission.status, TX_STATUS.SUBMITTED);
    assert.ok(submission.txHash);
    assert.equal(submission.network, 'tron-nile');
  });
});
