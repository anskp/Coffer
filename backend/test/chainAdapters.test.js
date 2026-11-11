/**
 * @file test/chainAdapters.test.js
 * @description Unit tests for Multi-Chain Adapters (EVM, Bitcoin, Solana).
 */

import { test, describe } from 'node:test';
import assert from 'node:assert';
import { evmAdapter } from '../src/chain-adapters/evmAdapter.js';
import { bitcoinAdapter } from '../src/chain-adapters/bitcoinAdapter.js';
import { solanaAdapter } from '../src/chain-adapters/solanaAdapter.js';

describe('Multi-Chain Adapters', () => {
  const sampleSecp256k1Pub = '044f355bdcb7cc0af728ef3cceb9615d90684bb5b2ca5f859ab0f0b704075871aa385b6b1b8ead809ca67454d9683fcf2ba03456d6fe2c4abe2b07f0fbdbb606c8';

  test('EVM: derives valid 20-byte address from uncompressed public key', () => {
    const address = evmAdapter.deriveAddress(sampleSecp256k1Pub);
    assert.ok(address.startsWith('0x'), 'Should start with 0x');
    assert.strictEqual(address.length, 42, 'Address length should be 42 characters');
    assert.strictEqual(address.toLowerCase(), '0x1d9707fa6fea5c2d9f90ddb7534c13ff9160ba32');
  });

  test('EVM: builds EIP-1559 transaction and generates Keccak-256 digest', async () => {
    const result = await evmAdapter.buildTransaction({
      chainKey: 'ETH_SEPOLIA',
      sourceAddress: '0x1d9707fa6fea5c2d9f90ddb7534c13ff9160ba32',
      destinationAddress: '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045',
      amountWei: '1000000000000000000', // 1 ETH
      nonce: 5,
    });

    assert.ok(result.signingDigest.startsWith('0x'));
    assert.strictEqual(result.signingDigest.length, 66);
    assert.strictEqual(result.chainId, 11155111);
  });

  test('Bitcoin: derives valid P2WPKH Bech32 address', () => {
    const address = bitcoinAdapter.deriveAddress(sampleSecp256k1Pub, 'testnet4');
    assert.ok(address.startsWith('tb1q'), 'Testnet Bech32 should start with tb1q');
    assert.ok(address.length >= 42, 'Address length should be >= 42');
  });

  test('Bitcoin: constructs UTXO transaction and produces BIP-143 digest', async () => {
    const sourceAddress = bitcoinAdapter.deriveAddress(sampleSecp256k1Pub, 'testnet4');
    const destAddress = 'tb1qw508d6qejxtdg4y5r3zarvary0c5xw7kxpjzsx';

    const tx = await bitcoinAdapter.buildTransaction({
      sourceAddress,
      destinationAddress: destAddress,
      amountSatoshis: '50000',
    });

    assert.ok(tx.signingDigest.startsWith('0x'));
    assert.strictEqual(tx.amountSatoshis, '50000');
    assert.ok(BigInt(tx.feeSatoshis) > 0n);
  });

  test('Solana: derives valid Base58 address and constructs transaction message', async () => {
    const sampleEd25519Pub = '3b6a27bcceb6a42d62a3a8d02a6f0d73653215771de243a63ac048a18b59da29';
    const address = solanaAdapter.deriveAddress(sampleEd25519Pub);
    assert.ok(address.length >= 32, 'Base58 address length should be >= 32');

    const result = await solanaAdapter.buildTransaction({
      sourceAddress: address,
      destinationAddress: '4Nd1mBQtrMJVYVfKf2PJy9NZXd9dGzPGmaNNJLvnehxD',
      lamports: 1000000000,
    });

    assert.ok(result.signingDigest.startsWith('0x'));
    assert.ok(result.serializedMessage);
  });
});

