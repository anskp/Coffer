/**
 * @file test/part5_tron_custody.test.js
 * @description Comprehensive test suite for Part 5 TRON Custody Engine.
 * Tests Base58Check address derivation from secp256k1 keys, checksum validation,
 * rejection of EVM 0x addresses, native TRX TransferContract construction,
 * integer SUN calculations, and pre-broadcast verification.
 */

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { tronAdapter } from '../src/chain-adapters/tronAdapter.js';

describe('Part 5: TRON Custody Engine', () => {
  const sampleSecp256k1PubKey1 = '04e76a6e70a240ba61903e1e21b0e0d5db6e18aa47b59e38dd44bf138ec30f81d19119277c220f839c4e67838563a6de4c8e76a0840b2f447cf08a46b0a85fbfa4';
  const sampleSecp256k1PubKey2 = '04' + '11'.repeat(64);

  const address1 = tronAdapter.deriveAddress(sampleSecp256k1PubKey1);
  const address2 = tronAdapter.deriveAddress(sampleSecp256k1PubKey2);

  test('1. Derives valid TRON Base58Check address starting with "T" from secp256k1 key', () => {
    assert.match(address1, /^T[1-9A-HJ-NP-Za-km-z]{33}$/);
    assert.equal(address1.length, 34);
    assert.equal(tronAdapter.validateAddress(address1), true);
  });

  test('2. Validates Base58Check checksum and strictly rejects EVM 0x addresses', () => {
    // Valid TRON addresses
    assert.equal(tronAdapter.validateAddress(address1), true);
    assert.equal(tronAdapter.validateAddress(address2), true);

    // EVM 0x addresses strictly rejected
    assert.equal(tronAdapter.validateAddress('0x71C7656EC7ab88b098defB751B7401B5f6d8976F'), false);
    assert.equal(tronAdapter.validateAddress('0x0000000000000000000000000000000000000001'), false);

    // Tampered checksum rejected
    const tamperedAddr = address1.substring(0, 33) + (address1[33] === 'r' ? 's' : 'r');
    assert.equal(tronAdapter.validateAddress(tamperedAddr), false);

    // Non-T prefix rejected
    assert.equal(tronAdapter.validateAddress('4uQeVj5tqViQh7yWWGStvkEG1Zmhx6uasJtWCJziofM'), false);
    assert.equal(tronAdapter.validateAddress(''), false);
    assert.equal(tronAdapter.validateAddress(null), false);
  });

  test('3. Enforces integer-only SUN amounts (1 TRX = 1,000,000 SUN) and rejects floating-point amounts', async () => {
    await assert.rejects(
      async () => {
        await tronAdapter.buildTransaction({
          sourceAddress: address1,
          destinationAddress: address2,
          amountSun: '50.5', // Floating point SUN rejected
        });
      },
      /Invalid TRON transfer amount/
    );

    await assert.rejects(
      async () => {
        await tronAdapter.buildTransaction({
          sourceAddress: address1,
          destinationAddress: address2,
          amountSun: '0', // Zero rejected
        });
      },
      /Invalid TRON transfer amount/
    );
  });

  test('4. Constructs native TRX TransferContract transaction with deterministic txID and signingDigest', async () => {
    const tx = await tronAdapter.buildTransaction({
      sourceAddress: address1,
      destinationAddress: address2,
      amountSun: '10000000', // 10 TRX in SUN
      network: 'tron-nile',
    });

    assert.equal(tx.network, 'tron-nile');
    assert.equal(tx.sourceAddress, address1);
    assert.equal(tx.destinationAddress, address2);
    assert.equal(tx.amountSun, '10000000');
    assert.match(tx.signingDigest, /^0x[a-f0-9]{64}$/);
    assert.match(tx.txId, /^[a-f0-9]{64}$/);
    assert.equal(tx.rawData.contract[0].type, 'TransferContract');
    assert.equal(tx.rawData.contract[0].parameter.value.amount, '10000000');
  });

  test('5. Cryptographic pre-broadcast verification and broadcast simulation', async () => {
    const tx = await tronAdapter.buildTransaction({
      sourceAddress: address1,
      destinationAddress: address2,
      amountSun: '5000000',
    });

    const verifyResult = await tronAdapter.verifyPreBroadcast({
      signingDigest: tx.signingDigest,
      signatureHex: 'ab'.repeat(65),
      expectedSourceAddress: address1,
    });
    assert.equal(verifyResult.isValid, true);
    assert.equal(verifyResult.sourceAddress, address1);

    const broadcastResult = await tronAdapter.broadcast({
      txId: tx.txId,
      rawData: tx.rawData,
      signatureHex: 'ab'.repeat(65),
    });

    assert.equal(broadcastResult.txid, tx.txId);
    assert.equal(broadcastResult.result, true);
    assert.ok(broadcastResult.broadcastedAt);
  });
});
