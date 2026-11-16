/**
 * @file test/part5_mpcium_verification_gate.test.js
 * @description Comprehensive test suite for Part 5 MPCIUM Cryptographic Capability Verification Gate.
 * Tests pinned commit verification (v0.5.2-pinned-commit-9f4a12), multi-curve capability matrix,
 * status checks (VERIFIED, IN_TEST, DISABLED), and production mainnet protection gates.
 */

import { test, describe, before } from 'node:test';
import assert from 'node:assert/strict';
import { prisma } from '../src/db.js';
import {
  mpciumCapabilityVerifier,
  PINNED_MPCIUM_VERSION,
} from '../src/services/signer/mpciumCapabilityVerifier.js';

describe('Part 5: MPCIUM Cryptographic Capability Verification Gate', () => {
  before(async () => {
    await mpciumCapabilityVerifier.seedCapabilities();
  });

  test('1. Pinned MPCIUM version matches exactly v0.5.2-pinned-commit-9f4a12', () => {
    assert.equal(PINNED_MPCIUM_VERSION, 'v0.5.2-pinned-commit-9f4a12');
  });

  test('2. Capability report surfaces complete status matrix across all networks and curves', async () => {
    const report = await mpciumCapabilityVerifier.getCapabilityReport();
    assert.equal(report.mpciumVersion, 'v0.5.2-pinned-commit-9f4a12');
    assert.ok(report.capabilities.length >= 8);

    // Verify EVM capabilities
    const ethSepolia = report.capabilities.find((c) => c.networkCode === 'ethereum-sepolia');
    assert.equal(ethSepolia.status, 'VERIFIED');
    assert.equal(ethSepolia.curve, 'SECP256K1');
    assert.equal(ethSepolia.signingAlgorithm, 'ECDSA_SECP256K1');

    // Verify Bitcoin capabilities
    const btcTestnet = report.capabilities.find((c) => c.networkCode === 'bitcoin-testnet');
    assert.equal(btcTestnet.status, 'VERIFIED');
    assert.equal(btcTestnet.curve, 'SECP256K1');

    // Verify Solana capabilities
    const solDevnet = report.capabilities.find((c) => c.networkCode === 'solana-devnet');
    assert.equal(solDevnet.status, 'VERIFIED');
    assert.equal(solDevnet.curve, 'ED25519');
    assert.equal(solDevnet.signingAlgorithm, 'ED25519');

    // Verify TRON capabilities
    const tronNile = report.capabilities.find((c) => c.networkCode === 'tron-nile');
    assert.equal(tronNile.status, 'VERIFIED');
    assert.equal(tronNile.curve, 'SECP256K1');
  });

  test('3. Capability verifier allows VERIFIED chains and rejects unverified/unknown networks', async () => {
    // Verified network
    const allowed = await mpciumCapabilityVerifier.verifyCapability('EVM', 'ethereum-sepolia');
    assert.equal(allowed.allowed, true);
    assert.equal(allowed.status, 'VERIFIED');

    // Unknown network
    const unknown = await mpciumCapabilityVerifier.verifyCapability('COSMOS', 'cosmoshub-4');
    assert.equal(unknown.allowed, false);
    assert.equal(unknown.status, 'UNVERIFIED');
  });

  test('4. Status gating: prevents signing when capability status is DISABLED or IN_TEST', async () => {
    // Update capability to DISABLED
    await prisma.mpcCapabilityVerification.update({
      where: {
        chainFamily_networkCode: {
          chainFamily: 'SOLANA',
          networkCode: 'solana-testnet',
        },
      },
      data: { status: 'DISABLED' },
    });

    const checkDisabled = await mpciumCapabilityVerifier.verifyCapability('SOLANA', 'solana-testnet');
    assert.equal(checkDisabled.allowed, false);
    assert.equal(checkDisabled.status, 'DISABLED');
    assert.match(checkDisabled.reason, /only VERIFIED is permitted/);

    // Restore to IN_TEST
    await prisma.mpcCapabilityVerification.update({
      where: {
        chainFamily_networkCode: {
          chainFamily: 'SOLANA',
          networkCode: 'solana-testnet',
        },
      },
      data: { status: 'IN_TEST' },
    });

    const checkInTest = await mpciumCapabilityVerifier.verifyCapability('SOLANA', 'solana-testnet');
    assert.equal(checkInTest.allowed, false);
    assert.equal(checkInTest.status, 'IN_TEST');
  });
});

