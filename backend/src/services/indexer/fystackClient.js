/**
 * @file services/indexer/fystackClient.js
 * @description HTTP client for querying Fystack Multi-Chain Indexer status and metrics.
 */

import { config } from '../../config/index.js';

export class FystackClient {
  constructor(statusUrl = config.indexer?.statusUrl || 'http://127.0.0.1:8088/status') {
    this.statusUrl = statusUrl;
    this.baseUrl = statusUrl.replace(/\/status\/?$/, '');
  }

  /**
   * Fetch live indexing status for all networks from Fystack Indexer
   * @returns {Promise<{timestamp: string, version: string, networks: Array}>}
   */
  async getStatus() {
    try {
      const res = await fetch(`${this.baseUrl}/status`, {
        signal: AbortSignal.timeout(3000),
      });
      if (!res.ok) {
        throw new Error(`Fystack Indexer responded with HTTP ${res.status}`);
      }
      return await res.json();
    } catch (err) {
      return {
        timestamp: new Date().toISOString(),
        version: '1.0.0',
        healthy: false,
        error: err.message,
        networks: [],
      };
    }
  }

  /**
   * Health check
   * @returns {Promise<boolean>}
   */
  async isHealthy() {
    try {
      const res = await fetch(`${this.baseUrl}/health`, {
        signal: AbortSignal.timeout(2000),
      });
      if (!res.ok) return false;
      const data = await res.json();
      return data.status === 'ok';
    } catch {
      return false;
    }
  }
}

export const fystackClient = new FystackClient();

