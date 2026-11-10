/**
 * @file chainAdapters.test.js
 * @description Unit tests for EVM and Bitcoin blockchain adapters.
 */

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import { EvmAdapter } from '../src/evm/evmAdapter.js';
import { BitcoinAdapter } from '../src/bitcoin/bitcoinAdapter.js';

describe('Blockchain Adapters Verification Tests', () => {
  const evmAdapter = new EvmAdapter({
    chainKey: 'ETH_SEPOLIA',
    chainId: 11155111,
    rpcUrl: 'https://rpc.sepolia.org',
  });

  const btcAdapter = new BitcoinAdapter({
    chainKey: 'BTC_TESTNET4',
    network: 'testnet',
  });

  // Well-known uncompressed secp256k1 public key (04 + 64 bytes)
  // Corresponding Ethereum address: 0x1D9707Fa6Fea5c2d9F90Ddb7534C13ff9160bA32
  const testPubKey = '044f355bdcb7cc0af728ef3cceb9615d90684bb5b2ca5f859ab0f0b704075871aa385b6b1b8ead809ca67454d9683fcf2ba03456d6fe2c4abe2b07f0fbdbb606c8';

  test('1. EVM: Address derivation from secp256k1 uncompressed public key', () => {
    const address = evmAdapter.deriveAddress(testPubKey);
    assert.equal(address, '0x1D9707Fa6Fea5c2d9F90Ddb7534C13ff9160bA32');
    assert.equal(evmAdapter.validateAddress(address), true);
  });

  test('2. EVM: Build EIP-1559 unsigned transaction digest', async () => {
    const fromAddress = '0x7E5F4552091A69125d5DfCb7b8C2659029395Bdf';
    const toAddress = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045';
    const amount = '1000000000000000000'; // 1 ETH

    const { signingDigestHex, serializedUnsignedTx } = await evmAdapter.buildTransactionDigest({
      fromAddress,
      toAddress,
      amount,
      nonce: 0,
    });

    assert.ok(signingDigestHex.startsWith('0x'));
    assert.equal(signingDigestHex.length, 66, 'Keccak-256 digest should be 32 bytes (66 hex chars with 0x)');
    assert.ok(serializedUnsignedTx.startsWith('0x02'), 'EIP-1559 transaction should start with 0x02 envelope');
  });

  test('3. EVM: Assemble signed raw transaction with MPC signature', async () => {
    const fromAddress = '0x7E5F4552091A69125d5DfCb7b8C2659029395Bdf';
    const toAddress = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045';
    const amount = '500000000000000000'; // 0.5 ETH

    const { serializedUnsignedTx } = await evmAdapter.buildTransactionDigest({
      fromAddress,
      toAddress,
      amount,
      nonce: 1,
    });

    const mockSignature = {
      r: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
      s: '0xabcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890',
      v: 27,
    };

    const rawSignedTx = evmAdapter.assembleSignedTransaction(serializedUnsignedTx, mockSignature);
    assert.ok(rawSignedTx.startsWith('0x02'), 'Signed transaction should preserve EIP-1559 envelope');
    assert.ok(rawSignedTx.length > serializedUnsignedTx.length, 'Signed transaction should include signature bytes');
  });

  test('4. Bitcoin: Compress secp256k1 public key and derive witness program', () => {
    const compressed = btcAdapter.compressPublicKey(testPubKey);
    assert.equal(compressed.length, 66, 'Compressed public key should be 33 bytes (66 hex chars)');
    assert.ok(compressed.startsWith('02') || compressed.startsWith('03'));

    const witnessProgram = btcAdapter.deriveWitnessProgram(testPubKey);
    assert.equal(witnessProgram.length, 40, 'Witness program should be 20 bytes (40 hex chars)');
  });

  test('5. Bitcoin: UTXO selection algorithm with fee and change calculation', () => {
    const utxos = [
      { txid: 'tx_01', vout: 0, amountSats: 50000n },
      { txid: 'tx_02', vout: 1, amountSats: 100000n },
      { txid: 'tx_03', vout: 0, amountSats: 25000n },
    ];

    const targetSats = 120000n; // Need 120,000 sats + fee
    const selection = btcAdapter.selectUtxos(utxos, targetSats, 10n);

    assert.equal(selection.selectedUtxos.length, 2, 'Should select tx_02 (100k) and tx_01 (50k)');
    assert.ok(selection.changeSats > 0n, 'Should produce change output');
    assert.ok(selection.feeSats > 0n, 'Should calculate non-zero fee');
    assert.equal(
      selection.selectedUtxos.reduce((acc, u) => acc + u.amountSats, 0n),
      targetSats + selection.changeSats + selection.feeSats,
      'Accumulated inputs must exactly match target + change + fee'
    );
  });
});
