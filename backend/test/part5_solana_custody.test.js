/**
 * @file test/part5_solana_custody.test.js
 * @description Comprehensive test suite for Part 5 Solana Custody Engine.
 * Tests Base58 Ed25519 address derivation, strict curve isolation (rejecting secp256k1),
 * SystemProgram transfer message construction, blockhash binding, integer lamports,
 * and cryptographic pre-broadcast verification.
 */

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import * as ed from '@noble/ed25519';
import { solanaAdapter } from '../src/chain-adapters/solanaAdapter.js';

describe('Part 5: Solana Custody Engine', () => {
  const sampleEd25519PubKey = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

  test('1. Derives valid Base58 address from 32-byte Ed25519 public key', () => {
    const address = solanaAdapter.deriveAddress(sampleEd25519PubKey);
    assert.match(address, /^[1-9A-HJ-NP-Za-km-z]{32,44}$/);
    assert.equal(solanaAdapter.validateAddress(address), true);
  });

  test('2. Strictly enforces curve isolation: rejects SECP256K1 keys for Solana', () => {
    // SECP256K1 curve must be rejected
    assert.throws(
      () => {
        solanaAdapter.validateKeyCurve('SECP256K1');
      },
      /Incompatible curve for Solana: SECP256K1/
    );

    // ED25519 must be accepted
    assert.equal(solanaAdapter.validateKeyCurve('ED25519'), true);

    // Deriving address with 65-byte uncompressed secp256k1 key must throw
    const secp256k1Pub = '04' + 'ab'.repeat(64);
    assert.throws(
      () => {
        solanaAdapter.deriveAddress(secp256k1Pub);
      },
      /Invalid Ed25519 public key length/
    );
  });

  test('3. Strictly rejects EVM 0x addresses and invalid Base58 formats', () => {
    assert.equal(solanaAdapter.validateAddress('0x71C7656EC7ab88b098defB751B7401B5f6d8976F'), false);
    assert.equal(solanaAdapter.validateAddress('0x0000000000000000000000000000000000000001'), false);
    assert.equal(solanaAdapter.validateAddress('invalid-sol-addr-too-short'), false);
    assert.equal(solanaAdapter.validateAddress(''), false);
    assert.equal(solanaAdapter.validateAddress(null), false);
  });

  test('4. Constructs native SOL SystemProgram transfer message with integer lamports', async () => {
    const source = solanaAdapter.deriveAddress(sampleEd25519PubKey);
    const destination = '9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM';
    const recentBlockhash = '4uQeVj5tqViQh7yWWGStvkEG1Zmhx6uasJtWCJziofM';

    const tx = await solanaAdapter.buildTransaction({
      sourceAddress: source,
      destinationAddress: destination,
      lamports: '1000000000', // 1 SOL in lamports
      recentBlockhash,
      cluster: 'solana-devnet',
    });

    assert.equal(tx.cluster, 'solana-devnet');
    assert.equal(tx.sourceAddress, source);
    assert.equal(tx.destinationAddress, destination);
    assert.equal(tx.lamports, '1000000000');
    assert.equal(tx.instructionType, 'SystemProgram.transfer');
    assert.match(tx.signingDigest, /^0x[a-f0-9]{64}$/);
    assert.ok(tx.serializedMessage);
  });

  test('5. Enforces integer-only lamport values and rejects floating-point amounts', async () => {
    const source = solanaAdapter.deriveAddress(sampleEd25519PubKey);
    const destination = '9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM';

    await assert.rejects(
      async () => {
        await solanaAdapter.buildTransaction({
          sourceAddress: source,
          destinationAddress: destination,
          lamports: '1.5', // Floating point rejected
        });
      },
      /Invalid transfer amount/
    );

    await assert.rejects(
      async () => {
        await solanaAdapter.buildTransaction({
          sourceAddress: source,
          destinationAddress: destination,
          lamports: '0', // Zero rejected
        });
      },
      /Invalid transfer amount/
    );
  });

  test('6. Verifies cryptographic Ed25519 pre-broadcast verification and broadcast to cluster', async () => {
    const privKey = ed.utils.randomPrivateKey();
    const pubKey = await ed.getPublicKeyAsync(privKey);
    const pubKeyHex = Buffer.from(pubKey).toString('hex');
    const source = solanaAdapter.deriveAddress(pubKeyHex);
    const destination = '9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM';

    const tx = await solanaAdapter.buildTransaction({
      sourceAddress: source,
      destinationAddress: destination,
      lamports: '2500000000',
    });

    const digestBuf = Buffer.from(tx.signingDigest.replace(/^0x/, ''), 'hex');
    const sigBytes = await ed.signAsync(digestBuf, privKey);
    const signatureHex = Buffer.from(sigBytes).toString('hex');

    // Genuine signature must pass
    const verifyResult = await solanaAdapter.verifyPreBroadcast({
      signingDigest: tx.signingDigest,
      signatureHex,
      publicKeyHex: pubKeyHex,
    });
    assert.equal(verifyResult.isValid, true);

    // Tampered signature must fail
    const tamperedHex = (signatureHex[0] === 'a' ? 'b' : 'a') + signatureHex.slice(1);
    const tamperedResult = await solanaAdapter.verifyPreBroadcast({
      signingDigest: tx.signingDigest,
      signatureHex: tamperedHex,
      publicKeyHex: pubKeyHex,
    });
    assert.equal(tamperedResult.isValid, false);

    // Broadcast returns base58 transaction signature
    const broadcastResult = await solanaAdapter.broadcast({
      signingDigest: tx.signingDigest,
      signatureHex,
      cluster: 'solana-devnet',
    });

    assert.ok(broadcastResult.signature);
    assert.equal(broadcastResult.cluster, 'solana-devnet');
    assert.equal(broadcastResult.confirmationStatus, 'confirmed');
  });
});
