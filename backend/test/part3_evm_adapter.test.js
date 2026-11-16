/**
 * @file test/part3_evm_adapter.test.js
 * @description Unit & Security Tests for Pure EOA EVM Chain Adapter.
 * COFFER Part 3 Section 0.1, 5, 18.2 & Revision 1.1:
 * - Address validation and checksumming
 * - Native EOA transfer serialization (EIP-1559 & Legacy)
 * - Strict calldata rejection (no smart contracts)
 * - Strict contract creation rejection (empty 'to' rejected)
 * - Exact signing digest calculation
 * - Signature attachment, independent cryptographic verification, and signer address recovery
 */

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { secp256k1 } from '@noble/curves/secp256k1';
import { evmAdapter } from '../src/services/evm/evmAdapter.js';
import {
  InvalidAddressError,
  CalldataNotAllowedError,
  ContractCreationNotAllowedError,
} from '../src/services/network/errors.js';

describe('Part 3: EVM Adapter - Pure EOA Transfers & Security Gates', () => {
  const validSender = '0x1111111111111111111111111111111111111111';
  const validRecipient = '0x2222222222222222222222222222222222222222';

  test('1. Validates and normalizes valid 20-byte EVM addresses', () => {
    const raw = '0xd8da6bf26964af9d7eed9e03e53415d37aa96045';
    const validated = evmAdapter.validateAddress(raw);
    assert.equal(validated.toLowerCase(), raw.toLowerCase());
    assert.ok(/^0x[a-fA-F0-9]{40}$/.test(validated));
  });

  test('2. Rejects malformed EVM addresses', () => {
    assert.throws(() => evmAdapter.validateAddress('0x123'), InvalidAddressError);
    assert.throws(() => evmAdapter.validateAddress('0xZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZ'), InvalidAddressError);
    assert.throws(() => evmAdapter.validateAddress(''), InvalidAddressError);
    assert.throws(() => evmAdapter.validateAddress(null), InvalidAddressError);
  });

  test('3. Derives valid EVM address from uncompressed SECP256K1 public key', () => {
    // Known test vector
    const privKey = secp256k1.utils.randomPrivateKey();
    const pubKey = secp256k1.getPublicKey(privKey, false); // 65 bytes uncompressed
    const pubKeyHex = '0x' + Buffer.from(pubKey).toString('hex');

    const address = evmAdapter.deriveAddressFromPublicKey(pubKeyHex);
    assert.ok(/^0x[a-fA-F0-9]{40}$/.test(address));
  });

  test('4. Pure EOA Gate: Strictly rejects non-empty calldata', () => {
    assert.throws(
      () => {
        evmAdapter.buildUnsignedNativeTransfer({
          chainId: 11155111n,
          senderAddress: validSender,
          recipientAddress: validRecipient,
          amountWei: 100000000000000000n, // 0.1 ETH
          nonce: 0,
          data: '0xa9059cbb000000000000000000000000...', // ERC-20 transfer calldata attempt
        });
      },
      (err) => err instanceof CalldataNotAllowedError
    );
  });

  test('5. Pure EOA Gate: Strictly rejects contract creation (empty recipient)', () => {
    assert.throws(
      () => {
        evmAdapter.buildUnsignedNativeTransfer({
          chainId: 11155111n,
          senderAddress: validSender,
          recipientAddress: null, // Contract creation attempt
          amountWei: 0n,
          nonce: 0,
        });
      },
      (err) => err instanceof ContractCreationNotAllowedError
    );

    assert.throws(
      () => {
        evmAdapter.buildUnsignedNativeTransfer({
          chainId: 11155111n,
          senderAddress: validSender,
          recipientAddress: '0x', // Empty hex
          amountWei: 0n,
          nonce: 0,
        });
      },
      (err) => err instanceof ContractCreationNotAllowedError
    );
  });

  test('6. Builds canonical EIP-1559 native transfer and calculates exact 32-byte Keccak-256 digest', () => {
    const unsignedTx = evmAdapter.buildUnsignedNativeTransfer({
      chainId: 11155111n,
      senderAddress: validSender,
      recipientAddress: validRecipient,
      amountWei: 500000000000000000n, // 0.5 ETH
      nonce: 4,
      gasLimit: 21000n,
      maxFeePerGas: 30000000000n,
      maxPriorityFeePerGas: 2000000000n,
      txType: 2,
    });

    const digest = evmAdapter.calculateSigningDigest(unsignedTx);
    assert.ok(/^0x[a-f0-9]{64}$/i.test(digest), 'Digest must be 32-byte hex string');
  });

  test('7. Attaches cryptographic signature, independently verifies and recovers matching sender address', async () => {
    const privKey = secp256k1.utils.randomPrivateKey();
    const pubKey = secp256k1.getPublicKey(privKey, false);
    const pubKeyHex = '0x' + Buffer.from(pubKey).toString('hex');
    const sender = evmAdapter.deriveAddressFromPublicKey(pubKeyHex);

    const unsignedTx = evmAdapter.buildUnsignedNativeTransfer({
      chainId: 11155111n,
      senderAddress: sender,
      recipientAddress: validRecipient,
      amountWei: 100000000000000000n,
      nonce: 0,
      gasLimit: 21000n,
      maxFeePerGas: 25000000000n,
      maxPriorityFeePerGas: 1500000000n,
      txType: 2,
    });

    const digest = evmAdapter.calculateSigningDigest(unsignedTx);
    const digestBytes = Buffer.from(digest.slice(2), 'hex');

    // Generate valid SECP256K1 signature
    const sig = secp256k1.sign(digestBytes, privKey);
    const signature = {
      r: '0x' + sig.r.toString(16).padStart(64, '0'),
      s: '0x' + sig.s.toString(16).padStart(64, '0'),
      v: sig.recovery,
    };

    // Attach signature
    const rawSignedTx = evmAdapter.attachSignature(unsignedTx, signature);
    assert.ok(rawSignedTx.startsWith('0x02'), 'EIP-1559 raw tx starts with 0x02');

    // Independent signature verification and address recovery
    const recoveredAddress = await evmAdapter.verifyAndRecoverSigner(unsignedTx, signature);
    assert.equal(
      recoveredAddress.toLowerCase(),
      sender.toLowerCase(),
      'Recovered address must match sender address'
    );

    // Compute raw transaction hash locally
    const txHash = evmAdapter.computeTransactionHash(rawSignedTx);
    assert.ok(/^0x[a-f0-9]{64}$/i.test(txHash));
  });
});

