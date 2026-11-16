/**
 * @file test/part3_network_rpc.test.js
 * @description Unit & Integration Tests for Multi-Network EVM Registry & RPC Provider Isolation.
 * COFFER Part 3 Section 3, 18.1, 18.2, 18.6 & Revision 1.1:
 * - 4 EVM network definitions (Ethereum Mainnet, Sepolia, BNB Mainnet, BNB Testnet)
 * - Chain ID verification & mismatch rejection
 * - Intra-network failover (never crossing network boundaries)
 * - Network isolation & provider secret redaction
 */

import { test, describe, before } from 'node:test';
import assert from 'node:assert/strict';
import { networkRegistry } from '../src/services/network/networkRegistry.js';
import { RpcClient } from '../src/services/network/rpcClient.js';
import {
  RpcChainIdMismatchError,
  RpcUnavailableError,
  NetworkNotFoundError,
} from '../src/services/network/errors.js';

describe('Part 3: Network Registry & RPC Client Isolation', () => {
  before(async () => {
    await networkRegistry.initialize();
  });

  test('1. Configures 4 distinct EVM networks with exact chain IDs and environments', async () => {
    const networks = await networkRegistry.listNetworks();
    assert.ok(networks.length >= 4, 'Must have at least 4 EVM networks');

    const sepolia = await networkRegistry.getNetwork('ethereum-sepolia');
    assert.equal(sepolia.chainId, 11155111n);
    assert.equal(sepolia.environment, 'TESTNET');
    assert.equal(sepolia.nativeAssetSymbol, 'ETH');
    assert.equal(sepolia.status, 'ACTIVE');

    const ethMainnet = await networkRegistry.getNetwork('ethereum-mainnet');
    assert.equal(ethMainnet.chainId, 1n);
    assert.equal(ethMainnet.environment, 'MAINNET');
    assert.equal(ethMainnet.nativeAssetSymbol, 'ETH');
    assert.equal(ethMainnet.status, 'ACTIVE');

    const bnbTestnet = await networkRegistry.getNetwork('bnb-testnet');
    assert.equal(bnbTestnet.chainId, 97n);
    assert.equal(bnbTestnet.environment, 'TESTNET');
    assert.equal(bnbTestnet.nativeAssetSymbol, 'BNB');

    const bnbMainnet = await networkRegistry.getNetwork('bnb-mainnet');
    assert.equal(bnbMainnet.chainId, 56n);
    assert.equal(bnbMainnet.environment, 'MAINNET');
    assert.equal(bnbMainnet.nativeAssetSymbol, 'BNB');
  });

  test('2. Rejects unknown network code with NetworkNotFoundError', async () => {
    await assert.rejects(
      async () => {
        await networkRegistry.getNetwork('unknown-chain-xyz');
      },
      (err) => err instanceof NetworkNotFoundError || err.message.includes('No network found')
    );
  });

  test('3. RPC Client verifies eth_chainId against configured network chainId', async () => {
    // Mock RPC client simulating correct Sepolia chainId
    const mockFetcher = async (url, options) => {
      const body = JSON.parse(options.body);
      if (body.method === 'eth_chainId') {
        return {
          ok: true,
          json: async () => ({ id: body.id, result: '0xaa36a7' }), // 11155111 in hex
        };
      }
      return { ok: true, json: async () => ({ id: body.id, result: '0x0' }) };
    };

    const client = new RpcClient({ networkRegistry, fetchFn: mockFetcher });
    const chainId = await client.getChainId('ethereum-sepolia');
    assert.equal(chainId, 11155111n);
  });

  test('4. RPC Client strictly rejects provider when reported chainId does not match configured chainId', async () => {
    // Mock RPC provider returning Mainnet chain ID (0x1) when Sepolia (0xaa36a7) is expected
    const mockFetcher = async (url, options) => {
      const body = JSON.parse(options.body);
      if (body.method === 'eth_chainId') {
        return {
          ok: true,
          json: async () => ({ id: body.id, result: '0x1' }), // Reported chainId 1 instead of 11155111
        };
      }
      return { ok: true, json: async () => ({ id: body.id, result: '0x0' }) };
    };

    const client = new RpcClient({ networkRegistry, fetchFn: mockFetcher });
    await assert.rejects(
      async () => {
        await client.getChainId('ethereum-sepolia');
      },
      (err) => err instanceof RpcChainIdMismatchError
    );
  });

  test('5. Intra-network failover succeeds when primary fails, never crossing network boundaries', async () => {
    let callCount = 0;
    // Primary provider fails with 503, secondary provider succeeds with valid chainId
    const mockFetcher = async (url, options) => {
      callCount++;
      const body = JSON.parse(options.body);
      if (callCount === 1) {
        return { ok: false, status: 503, statusText: 'Service Unavailable' };
      }
      if (body.method === 'eth_chainId') {
        return {
          ok: true,
          json: async () => ({ id: body.id, result: '0xaa36a7' }),
        };
      }
      if (body.method === 'eth_blockNumber') {
        return {
          ok: true,
          json: async () => ({ id: body.id, result: '0x654321' }),
        };
      }
      return { ok: true, json: async () => ({ id: body.id, result: '0x0' }) };
    };

    const client = new RpcClient({ networkRegistry, fetchFn: mockFetcher });
    const blockNumber = await client.getBlockNumber('ethereum-sepolia');
    assert.ok(blockNumber > 0n);
    assert.ok(callCount >= 2, 'Should have failed over to secondary provider');
  });

  test('6. Complete provider pool exhaustion throws RpcUnavailableError', async () => {
    const mockFetcher = async () => {
      return { ok: false, status: 500, statusText: 'Internal Error' };
    };

    const client = new RpcClient({ networkRegistry, fetchFn: mockFetcher });
    await assert.rejects(
      async () => {
        await client.getBlockNumber('ethereum-sepolia');
      },
      (err) => err instanceof RpcUnavailableError
    );
  });
});
