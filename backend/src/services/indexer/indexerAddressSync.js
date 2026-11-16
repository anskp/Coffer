/**
 * @file services/indexer/indexerAddressSync.js
 * @description Synchronizes COFFER wallet addresses into Fystack Multi-Chain Indexer's PostgreSQL repository.
 * COFFER Part 3 / Institutional Custody Architecture.
 */

import pg from 'pg';
import { config } from '../../config/index.js';
import { prisma as cofferDb } from '../../db.js';

const { Pool } = pg;

export class IndexerAddressSync {
  constructor(options = {}) {
    this.postgresUrl = options.postgresUrl || config.indexer?.postgresUrl || 'postgres://postgres:postgres@127.0.0.1:5432/postgres';
    this.pool = null;
    this.initialized = false;
  }

  /**
   * Initializes PostgreSQL pool connection
   */
  async initialize() {
    if (this.initialized && this.pool) return;
    try {
      this.pool = new Pool({
        connectionString: this.postgresUrl,
        max: 5,
        idleTimeoutMillis: 10000,
        connectionTimeoutMillis: 3000,
      });

      // Verify connectivity and ensure schema
      const client = await this.pool.connect();
      try {
        await client.query(`
          CREATE TABLE IF NOT EXISTS wallet_addresses (
            id BIGSERIAL PRIMARY KEY,
            created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
            deleted_at TIMESTAMP WITH TIME ZONE,
            address VARCHAR(255) NOT NULL,
            type VARCHAR(64) NOT NULL,
            standard VARCHAR(64)
          );
          CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_address ON wallet_addresses (address);
          CREATE INDEX IF NOT EXISTS idx_wallet_address_type ON wallet_addresses (type);
        `);
      } finally {
        client.release();
      }

      this.initialized = true;
    } catch (err) {
      console.warn(`[IndexerAddressSync] PostgreSQL pool initialization warning: ${err.message}`);
    }
  }

  /**
   * Maps COFFER network identifier to Fystack Indexer network type
   * @param {string} networkId 
   * @returns {{ type: string, standard: string }}
   */
  mapNetworkToType(networkId = '') {
    const net = (networkId || '').toLowerCase();
    if (net.includes('bitcoin') || net.includes('btc')) {
      return { type: 'btc', standard: 'native' };
    }
    if (net.includes('solana') || net.includes('sol')) {
      return { type: 'sol', standard: 'native' };
    }
    if (net.includes('tron') || net.includes('trx')) {
      return { type: 'tron', standard: 'trc20' };
    }
    if (net.includes('ton')) {
      return { type: 'ton', standard: 'native' };
    }
    if (net.includes('sui')) {
      return { type: 'sui', standard: 'native' };
    }
    if (net.includes('aptos') || net.includes('apt')) {
      return { type: 'apt', standard: 'native' };
    }
    if (net.includes('cosmos') || net.includes('osmosis') || net.includes('celestia')) {
      return { type: 'cosmos', standard: 'native' };
    }
    // Default to EVM for ethereum, polygon, bnb, base, arbitrum, etc.
    return { type: 'evm', standard: 'native' };
  }

  /**
   * Synchronizes an address to Fystack Indexer PostgreSQL repository
   * @param {object} param0 
   * @param {string} param0.address
   * @param {string} [param0.networkId]
   * @param {string} [param0.type]
   * @param {string} [param0.standard]
   * @returns {Promise<object>}
   */
  async syncAddress({ address, networkId, type, standard }) {
    if (!address) throw new Error('Address is required');
    if (!this.initialized) await this.initialize();

    const mapped = networkId ? this.mapNetworkToType(networkId) : { type: type || 'evm', standard: standard || 'native' };
    const addressType = type || mapped.type;
    const addressStandard = standard || mapped.standard;

    if (!this.pool) {
      return { address, type: addressType, standard: addressStandard, synced: false, reason: 'database_unavailable' };
    }

    const query = `
      INSERT INTO wallet_addresses (address, type, standard, updated_at)
      VALUES ($1, $2, $3, CURRENT_TIMESTAMP)
      ON CONFLICT (address) DO UPDATE
      SET updated_at = CURRENT_TIMESTAMP,
          type = EXCLUDED.type,
          standard = EXCLUDED.standard
      RETURNING id, address, type, standard, created_at, updated_at;
    `;

    const res = await this.pool.query(query, [address, addressType, addressStandard]);
    return { ...res.rows[0], synced: true };
  }

  /**
   * Bootstraps and synchronizes all active addresses in coffer_db to PostgreSQL
   * @returns {Promise<{ synced: number, total: number }>}
   */
  async syncAllCofferAddresses() {
    if (!this.initialized) await this.initialize();
    if (!this.pool) return { synced: 0, total: 0, error: 'Database pool unavailable' };

    const addresses = await cofferDb.walletAddress.findMany({
      include: { network: true },
    });

    let synced = 0;
    for (const item of addresses) {
      try {
        const netId = item.network?.id || item.networkId || 'ethereum-sepolia';
        const { type, standard } = this.mapNetworkToType(netId);
        await this.syncAddress({
          address: item.address,
          type,
          standard,
        });
        synced++;
      } catch (err) {
        console.warn(`[IndexerAddressSync] Failed syncing address ${item.address}: ${err.message}`);
      }
    }

    return { synced, total: addresses.length };
  }

  /**
   * Retrieves monitored addresses from PostgreSQL
   * @param {object} options
   * @param {number} [options.limit=100]
   * @param {number} [options.offset=0]
   * @param {string} [options.type]
   * @returns {Promise<Array>}
   */
  async listMonitoredAddresses({ limit = 100, offset = 0, type } = {}) {
    if (!this.initialized) await this.initialize();
    if (!this.pool) return [];

    let query = 'SELECT id, address, type, standard, created_at, updated_at FROM wallet_addresses WHERE deleted_at IS NULL';
    const params = [];

    if (type) {
      params.push(type);
      query += ` AND type = $${params.length}`;
    }

    params.push(limit);
    query += ` ORDER BY id DESC LIMIT $${params.length}`;

    params.push(offset);
    query += ` OFFSET $${params.length}`;

    const res = await this.pool.query(query, params);
    return res.rows;
  }

  /**
   * Close the pool
   */
  async close() {
    if (this.pool) {
      await this.pool.end();
      this.pool = null;
      this.initialized = false;
    }
  }
}

export const indexerAddressSync = new IndexerAddressSync();

