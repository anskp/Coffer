/**
 * @file mpciumAdapter.js
 * @description Bridges COFFER's SignerProvider to a running MPCIUM node cluster (Fystack Go / tss-lib).
 */

import { SignerProvider } from '../signerProvider.js';

export class MpciumSignerAdapter extends SignerProvider {
  /**
   * @param {object} config
   * @param {string} config.mpciumEndpoint - Base URL or endpoint of MPCIUM cluster coordinator (e.g. http://127.0.0.1:8080)
   * @param {string} [config.apiKey] - Optional cluster API key / auth token
   * @param {number} [config.timeoutMs] - Request timeout in ms (default 15000)
   */
  constructor(config) {
    super();
    this.mpciumEndpoint = config.mpciumEndpoint || 'http://127.0.0.1:8080';
    this.apiKey = config.apiKey || '';
    this.timeoutMs = config.timeoutMs || 15000;
  }

  /**
   * Generates a new threshold key in MPCIUM.
   * @override
   */
  async createKey(clusterId, curve, threshold, totalShares) {
    const payload = {
      cluster_id: clusterId,
      curve: curve.toLowerCase(),
      threshold: threshold,
      parties: totalShares,
    };

    const res = await this._post('/v1/mpc/keygen', payload);
    return {
      keyReferenceId: res.key_id,
      publicKeyHex: res.public_key,
      chainCodeHex: res.chain_code || null,
    };
  }

  /**
   * Triggers a threshold signing round in MPCIUM with authorization grant checks.
   * @override
   */
  async signDigest(authGrant, keyReferenceId, digestHex) {
    const payload = {
      key_id: keyReferenceId,
      digest: digestHex.replace(/^0x/, ''),
      auth_grant: authGrant,
    };

    const res = await this._post('/v1/mpc/sign', payload);

    return {
      r: res.r,
      s: res.s,
      v: res.v ?? res.recovery_id ?? 0,
      rawSignatureHex: res.raw_signature || `${res.r}${res.s}`,
    };
  }

  /**
   * Triggers dynamic-group resharing in MPCIUM (tss-lib dynamic resharing).
   * @override
   */
  async reshareKey(keyReferenceId, oldNodeIds, newNodeIds, newThreshold) {
    const payload = {
      key_id: keyReferenceId,
      old_parties: oldNodeIds,
      new_parties: newNodeIds,
      new_threshold: newThreshold,
    };

    const res = await this._post('/v1/mpc/reshare', payload);
    return res.success === true;
  }

  /**
   * Checks cluster node health and quorum availability.
   * @override
   */
  async getClusterHealth(clusterId) {
    try {
      const res = await this._get(`/v1/mpc/clusters/${clusterId}/health`);
      return {
        status: res.healthy ? 'HEALTHY' : 'DEGRADED',
        quorumAvailable: res.quorum_available === true,
        activeNodes: res.active_nodes || [],
      };
    } catch (err) {
      return {
        status: 'UNAVAILABLE',
        quorumAvailable: false,
        activeNodes: [],
      };
    }
  }

  async _post(path, body) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await fetch(`${this.mpciumEndpoint}${path}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(this.apiKey ? { 'X-Cluster-Key': this.apiKey } : {}),
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`MPCIUM API Error (${response.status}): ${errorText}`);
      }

      return await response.json();
    } finally {
      clearTimeout(timeoutId);
    }
  }

  async _get(path) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await fetch(`${this.mpciumEndpoint}${path}`, {
        method: 'GET',
        headers: {
          ...(this.apiKey ? { 'X-Cluster-Key': this.apiKey } : {}),
        },
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error(`MPCIUM API Error (${response.status})`);
      }

      return await response.json();
    } finally {
      clearTimeout(timeoutId);
    }
  }
}

