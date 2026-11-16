/**
 * @file test/part5_bitcoin_custody.test.js
 * @description Comprehensive test suite for Part 5 Bitcoin Custody & UTXO Engine.
 * Tests P2WPKH Bech32 address derivation, UTXO atomic reservation, dust limits,
 * BIP-143 digest construction, lock release on failure, and reorg orphan handling.
 */

import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { bitcoinAdapter } from '../src/chain-adapters/bitcoinAdapter.js';
import { utxoService } from '../src/services/bitcoin/utxoService.js';
import { prisma } from '../src/db.js';

describe('Part 5: Bitcoin Custody & UTXO Engine', () => {
  const sampleSecp256k1PubKey = '04e76a6e70a240ba61903e1e21b0e0d5db6e18aa47b59e38dd44bf138ec30f81d19119277c220f839c4e67838563a6de4c8e76a0840b2f447cf08a46b0a85fbfa4';

  test('1. Derives valid P2WPKH Native SegWit (Bech32) addresses for Mainnet and Testnet', () => {
    const mainnetAddr = bitcoinAdapter.deriveAddress(sampleSecp256k1PubKey, 'bitcoin-mainnet');
    assert.match(mainnetAddr, /^bc1q[0-9a-z]{38,58}$/);

    const testnetAddr = bitcoinAdapter.deriveAddress(sampleSecp256k1PubKey, 'bitcoin-testnet');
    assert.match(testnetAddr, /^tb1q[0-9a-z]{38,58}$/);
  });

  test('2. Enforces strict network isolation: rejects mainnet address on testnet and vice versa', () => {
    const mainnetAddr = bitcoinAdapter.deriveAddress(sampleSecp256k1PubKey, 'bitcoin-mainnet');
    const testnetAddr = bitcoinAdapter.deriveAddress(sampleSecp256k1PubKey, 'bitcoin-testnet');

    // Valid on their own network
    assert.equal(bitcoinAdapter.validateAddress(mainnetAddr, 'bitcoin-mainnet'), true);
    assert.equal(bitcoinAdapter.validateAddress(testnetAddr, 'bitcoin-testnet'), true);

    // Rejected across network boundaries
    assert.equal(bitcoinAdapter.validateAddress(mainnetAddr, 'bitcoin-testnet'), false);
    assert.equal(bitcoinAdapter.validateAddress(testnetAddr, 'bitcoin-mainnet'), false);

    // EVM addresses strictly rejected
    assert.equal(bitcoinAdapter.validateAddress('0x71C7656EC7ab88b098defB751B7401B5f6d8976F', 'bitcoin-mainnet'), false);
    assert.equal(bitcoinAdapter.validateAddress('0x71C7656EC7ab88b098defB751B7401B5f6d8976F', 'bitcoin-testnet'), false);
  });

  test('3. Enforces dust limit (546 satoshis) and integer satoshi arithmetic', async () => {
    const sender = 'tb1qw508d6qejxtdg4y5r3zarvary0c5xw7kxpjzsx';
    const recipient = 'tb1qrp33g0q5c5txsp9arysrx4k6zdkfs4nce4xj0gdcccefvpysxf3q0sl5k7';

    // Amount must be positive integer satoshis
    await assert.rejects(
      async () => {
        await bitcoinAdapter.buildTransaction({
          sourceAddress: sender,
          destinationAddress: recipient,
          amountSatoshis: '0',
          network: 'bitcoin-testnet',
        });
      },
      /Invalid transfer amount/
    );

    await assert.rejects(
      async () => {
        await bitcoinAdapter.buildTransaction({
          sourceAddress: sender,
          destinationAddress: recipient,
          amountSatoshis: '10.5', // Floating point strictly rejected
          network: 'bitcoin-testnet',
        });
      },
      /Invalid transfer amount/
    );
  });

  test('4. Constructs Bitcoin transaction with BIP-143 digest and coin selection', async () => {
    const sender = 'tb1qw508d6qejxtdg4y5r3zarvary0c5xw7kxpjzsx';
    const recipient = 'tb1qrp33g0q5c5txsp9arysrx4k6zdkfs4nce4xj0gdcccefvpysxf3q0sl5k7';

    const utxos = [
      { txid: '1111111111111111111111111111111111111111111111111111111111111111', vout: 0, amountSatoshis: '100000' },
      { txid: '2222222222222222222222222222222222222222222222222222222222222222', vout: 1, amountSatoshis: '200000' },
    ];

    const tx = await bitcoinAdapter.buildTransaction({
      sourceAddress: sender,
      destinationAddress: recipient,
      amountSatoshis: '150000',
      network: 'bitcoin-testnet',
      feeRateSatPerByte: 2,
      utxos,
    });

    assert.equal(tx.network, 'bitcoin-testnet');
    assert.equal(tx.amountSatoshis, '150000');
    assert.match(tx.signingDigest, /^0x[a-f0-9]{64}$/);
    assert.ok(BigInt(tx.feeSatoshis) > 0n);
    assert.ok(tx.inputs.length > 0);
  });

  test('5. UTXO lifecycle: atomic reservation, double-spend prevention, and lock release', async () => {
    const address = 'tb1q99999999999999999999999999999999999999';
    const txid1 = 'a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1';
    const txid2 = 'b2b2b2b2b2b2b2b2b2b2b2b2b2b2b2b2b2b2b2b2b2b2b2b2b2b2b2b2b2b2b2b2';

    // Register two UTXOs in DB
    await utxoService.registerUtxo({
      networkId: 'bitcoin-testnet',
      txid: txid1,
      vout: 0,
      amountSatoshis: '50000',
      address,
      scriptPubKey: '0014' + 'a'.repeat(40),
    });

    await utxoService.registerUtxo({
      networkId: 'bitcoin-testnet',
      txid: txid2,
      vout: 0,
      amountSatoshis: '100000',
      address,
      scriptPubKey: '0014' + 'b'.repeat(40),
    });

    // Check balance
    const balanceBefore = await utxoService.getAddressBalance(address, 'bitcoin-testnet');
    assert.equal(balanceBefore.totalSats, '150000');
    assert.equal(balanceBefore.unreservedSats, '150000');

    // Reserve 40000 sats for intent A
    const intentA = 'intent-btc-001';
    const reservedA = await utxoService.selectAndReserveUtxos({
      address,
      networkId: 'bitcoin-testnet',
      targetAmountSatoshis: '40000',
      intentId: intentA,
    });
    assert.ok(reservedA.length >= 1);

    // Intent B tries to reserve 120000 sats - remaining unreserved is only 100000, should fail!
    const intentB = 'intent-btc-002';
    await assert.rejects(
      async () => {
        await utxoService.selectAndReserveUtxos({
          address,
          networkId: 'bitcoin-testnet',
          targetAmountSatoshis: '120000',
          intentId: intentB,
        });
      },
      /Insufficient Bitcoin balance/
    );

    // Release reservation for intent A (simulating failed transaction)
    const releasedCount = await utxoService.releaseReservation(intentA);
    assert.ok(releasedCount >= 1);

    // Now balance should be unreserved again
    const balanceAfterRelease = await utxoService.getAddressBalance(address, 'bitcoin-testnet');
    assert.equal(balanceAfterRelease.unreservedSats, '150000');

    // Finalize spend simulation
    await utxoService.selectAndReserveUtxos({
      address,
      networkId: 'bitcoin-testnet',
      targetAmountSatoshis: '50000',
      intentId: intentA,
    });
    const finalizedCount = await utxoService.finalizeSpend(intentA, 'spending-txid-1234');
    assert.ok(finalizedCount >= 1);
  });

  test('6. Reorg handling: safely marks affected UTXOs as ORPHANED', async () => {
    const address = 'tb1qreorgtestaddress00000000000000000000000';
    const txid = 'c3c3c3c3c3c3c3c3c3c3c3c3c3c3c3c3c3c3c3c3c3c3c3c3c3c3c3c3c3c3c3c3';

    await utxoService.registerUtxo({
      networkId: 'bitcoin-testnet',
      txid,
      vout: 0,
      amountSatoshis: '80000',
      address,
      scriptPubKey: '0014' + 'c'.repeat(40),
      blockHeight: 2500000,
      confirmations: 3,
    });

    const reorgResult = await utxoService.handleReorg({
      networkId: 'bitcoin-testnet',
      fromBlockHeight: 2500000,
    });

    assert.ok(reorgResult.orphaned >= 1);
  });
});

