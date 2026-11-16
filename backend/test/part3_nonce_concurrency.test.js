/**
 * @file test/part3_nonce_concurrency.test.js
 * @description Nonce Manager Concurrency & Collision Prevention Tests.
 * COFFER Part 3 Section 11 & Revision 1.1:
 * - Scoped by (networkId, senderAddress)
 * - Atomic sequential nonce assignment under concurrent load
 * - Reservation release and abandonment recovery
 */

import { test, describe, before } from 'node:test';
import assert from 'node:assert/strict';
import { prisma } from '../src/db.js';
import { NonceManager } from '../src/services/evm/nonceManager.js';
import { networkRegistry } from '../src/services/network/networkRegistry.js';

describe('Part 3: Nonce Manager Concurrency & Reservation Lifecycle', () => {
  let sepoliaNetwork;
  const testAddress = '0x3333333333333333333333333333333333333333';

  before(async () => {
    await networkRegistry.initialize();
    sepoliaNetwork = await networkRegistry.getNetwork('ethereum-sepolia');

    // Clean up existing test nonce reservations
    await prisma.nonceReservation.deleteMany({
      where: {
        networkId: sepoliaNetwork.id,
        senderAddress: testAddress.toLowerCase(),
      },
    });
  });

  test('1. Concurrently reserves sequential, non-colliding nonces for identical sender', async () => {
    // Mock RPC returning starting nonce of 10
    const mockRpcClient = {
      getTransactionCount: async () => 10,
    };

    const manager = new NonceManager({ prisma, rpcClient: mockRpcClient });

    // Launch 5 concurrent nonce reservations
    const count = 5;
    const promises = [];
    for (let i = 0; i < count; i++) {
      const intentId = `test-intent-concurrent-${i}-${Date.now()}`;
      promises.push(
        manager.reserveNonce({
          networkId: sepoliaNetwork.id,
          senderAddress: testAddress,
          intentId,
        })
      );
    }

    const reservations = await Promise.all(promises);
    assert.equal(reservations.length, count);

    // Extract reserved nonces
    const nonces = reservations.map((r) => r.nonce);
    const uniqueNonces = new Set(nonces);

    // Every nonce must be unique! Zero collisions
    assert.equal(uniqueNonces.size, count, 'Zero collisions allowed under concurrency');

    // Must be sequential starting from 10
    nonces.sort((a, b) => a - b);
    assert.deepEqual(nonces, [10, 11, 12, 13, 14]);
  });

  test('2. Releases abandoned reservation safely, making nonce available for reconciliation', async () => {
    const mockRpcClient = {
      getTransactionCount: async () => 20,
    };

    const manager = new NonceManager({ prisma, rpcClient: mockRpcClient });
    const intentId = `test-intent-cancel-${Date.now()}`;

    const reservation = await manager.reserveNonce({
      networkId: sepoliaNetwork.id,
      senderAddress: testAddress,
      intentId,
    });

    assert.equal(reservation.status, 'RESERVED');

    // Release reservation
    const released = await manager.releaseNonce(intentId);
    assert.equal(released.status, 'RELEASED');

    // Verify in database
    const dbRecord = await prisma.nonceReservation.findUnique({
      where: { id: reservation.id },
    });
    assert.equal(dbRecord.status, 'RELEASED');
  });

  test('3. Nonce reservations are strictly isolated by network', async () => {
    const bnbNetwork = await networkRegistry.getNetwork('bnb-testnet');
    const mockRpcClient = {
      getTransactionCount: async (netId) => (netId === sepoliaNetwork.id ? 100 : 5),
    };

    const manager = new NonceManager({ prisma, rpcClient: mockRpcClient });

    const sepoliaReservation = await manager.reserveNonce({
      networkId: sepoliaNetwork.id,
      senderAddress: testAddress,
      intentId: `intent-sep-${Date.now()}`,
    });

    const bnbReservation = await manager.reserveNonce({
      networkId: bnbNetwork.id,
      senderAddress: testAddress,
      intentId: `intent-bnb-${Date.now()}`,
    });

    // Sepolia reservation must reflect Sepolia chain state
    assert.ok(sepoliaReservation.nonce >= 100);
    // BNB reservation must reflect BNB chain state, NOT Sepolia state (which is >= 100)
    assert.ok(bnbReservation.nonce < 50, 'BNB nonce is isolated from Sepolia state');
  });
});
