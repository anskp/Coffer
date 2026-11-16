/**
 * @file sdk/src/index.js
 * @description Official Type-Safe TypeScript & JavaScript SDK for COFFER Digital Asset Custody Platform.
 */

import crypto from 'node:crypto';

export class CofferError extends Error {
  constructor(message, status, code, data = null) {
    super(message);
    this.name = 'CofferError';
    this.status = status;
    this.code = code;
    this.data = data;
  }
}

export class CofferClient {
  /**
   * Initializes a new COFFER API Client.
   * @param {import('./index.d.ts').CofferClientConfig} config
   */
  constructor({ apiKey, baseUrl = 'http://127.0.0.1:3000', environment = null, timeoutMs = 30000 }) {
    if (!apiKey || typeof apiKey !== 'string') {
      throw new CofferError('A valid COFFER API key is required (e.g. coff_live_... or coff_test_...)', 400, 'INVALID_API_KEY');
    }

    this.apiKey = apiKey.trim();
    this.baseUrl = baseUrl.replace(/\/+$/, '');
    this.timeoutMs = timeoutMs;

    if (environment) {
      this.environment = environment.toLowerCase();
    } else {
      this.environment = this.apiKey.startsWith('coff_test_') ? 'sandbox' : 'production';
    }

    this._initModules();
  }

  /**
   * Internal request dispatcher with Bearer authentication and JSON handling.
   * @private
   */
  async _request(endpoint, options = {}) {
    const url = `${this.baseUrl}${endpoint.startsWith('/') ? '' : '/'}${endpoint}`;
    const headers = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${this.apiKey}`,
      'x-coffer-sdk-version': '1.0.0',
      'x-coffer-environment': this.environment,
      ...(options.headers || {}),
    };

    if (options.idempotencyKey) {
      headers['x-idempotency-key'] = options.idempotencyKey;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const res = await fetch(url, {
        method: options.method || 'GET',
        headers,
        body: options.body ? JSON.stringify(options.body) : undefined,
        signal: controller.signal,
      });

      clearTimeout(timer);

      let data;
      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        data = await res.json();
      } else {
        data = await res.text();
      }

      if (!res.ok) {
        const errorMsg = data?.message || data?.error || res.statusText;
        const errorCode = data?.code || (res.status === 403 ? 'INSUFFICIENT_SCOPE' : 'API_ERROR');
        throw new CofferError(errorMsg, res.status, errorCode, data);
      }

      return data;
    } catch (err) {
      clearTimeout(timer);
      if (err instanceof CofferError) throw err;
      throw new CofferError(err.message, 500, 'NETWORK_ERROR', err);
    }
  }

  /**
   * Initializes scoped sub-namespaces.
   * @private
   */
  _initModules() {
    // 1. Vaults API
    this.vaults = {
      list: async (params = {}) => {
        const qs = new URLSearchParams();
        if (params.limit) qs.append('limit', String(params.limit));
        if (params.namePrefix) qs.append('namePrefix', params.namePrefix);
        const query = qs.toString() ? `?${qs.toString()}` : '';
        return this._request(`/v1/vault/accounts${query}`);
      },

      get: async (vaultId) => {
        return this._request(`/v1/vault/accounts/${vaultId}`);
      },

      create: async ({ name, vaultType = 'CLIENT', customerRefId, autoFuel = false, hiddenOnUI = false }) => {
        return this._request('/v1/vault/accounts', {
          method: 'POST',
          body: { name, vaultType, customerRefId, autoFuel, hiddenOnUI },
        });
      },
    };

    // 2. Wallets & Addresses API
    this.wallets = {
      create: async ({ vaultId, assetId }) => {
        return this._request(`/v1/vault/accounts/${vaultId}/wallets`, {
          method: 'POST',
          body: { assetId },
        });
      },

      get: async (vaultId, assetId) => {
        return this._request(`/v1/vault/accounts/${vaultId}/${assetId}`);
      },

      deriveAddress: async (walletId, { networkCode = null, customerRefId = null } = {}) => {
        return this._request(`/v1/wallets/${walletId}/addresses`, {
          method: 'POST',
          body: { networkCode, customerRefId },
        });
      },
    };

    // 3. Transactions & Transfers API
    this.transfers = {
      create: async ({
        sourceVaultId,
        destinationAddress,
        amount,
        assetId,
        feeLevel = 'MEDIUM',
        idempotencyKey = null,
        note = null,
      }) => {
        // Enforce integer base units check
        const amountStr = String(amount);
        if (amountStr.includes('.')) {
          throw new CofferError(
            `Amount must be an integer in base units (wei, satoshis, lamports, SUN). Received floating-point: ${amountStr}`,
            400,
            'INVALID_INTEGER_AMOUNT'
          );
        }

        return this._request('/v1/transactions', {
          method: 'POST',
          idempotencyKey: idempotencyKey || `sdk-tx-${crypto.randomUUID()}`,
          body: {
            assetId,
            source: { type: 'VAULT_ACCOUNT', id: sourceVaultId },
            destination: { type: 'ONE_TIME_ADDRESS', address: destinationAddress },
            amount: amountStr,
            feeLevel,
            note,
          },
        });
      },

      get: async (transferId) => {
        return this._request(`/v1/transactions/${transferId}`);
      },

      list: async (params = {}) => {
        const qs = new URLSearchParams();
        if (params.status) qs.append('status', params.status);
        if (params.assetId) qs.append('assetId', params.assetId);
        if (params.limit) qs.append('limit', String(params.limit));
        const query = qs.toString() ? `?${qs.toString()}` : '';
        return this._request(`/v1/transactions${query}`);
      },

      approve: async (transferId, comment = 'Approved via CofferClient') => {
        return this._request(`/v1/transactions/${transferId}/approve`, {
          method: 'POST',
          body: { comment },
        });
      },

      reject: async (transferId, reason = 'Rejected via CofferClient') => {
        return this._request(`/v1/transactions/${transferId}/reject`, {
          method: 'POST',
          body: { reason },
        });
      },
    };

    // 4. Developer Platform API
    this.developer = {
      listApplications: async () => {
        return this._request('/v1/developer/applications');
      },

      getApplication: async (id) => {
        return this._request(`/v1/developer/applications/${id}`);
      },

      createApplication: async ({ name, description = null, environment = 'SANDBOX', rateLimitRpm = 600 }) => {
        return this._request('/v1/developer/applications', {
          method: 'POST',
          body: { name, description, environment, rateLimitRpm },
        });
      },

      generateKey: async (applicationId, { name, scopes = ['wallets:read'], expiresAt = null }) => {
        return this._request(`/v1/developer/applications/${applicationId}/keys`, {
          method: 'POST',
          body: { name, scopes, expiresAt },
        });
      },

      revokeKey: async (applicationId, keyId) => {
        return this._request(`/v1/developer/applications/${applicationId}/keys/${keyId}`, {
          method: 'DELETE',
        });
      },

      getMetrics: async (applicationId) => {
        return this._request(`/v1/developer/applications/${applicationId}/metrics`);
      },
    };

    // 5. Webhooks API & Cryptographic Verifier
    this.webhooks = {
      /**
       * Verifies an incoming webhook HMAC-SHA256 signature against the raw body and secret.
       * @param {string|object} payload - The raw request body or parsed payload
       * @param {string} signature - The x-coffer-signature header or hex signature
       * @param {string} secret - The endpoint signing secret
       * @returns {boolean}
       */
      verifySignature: (payload, signature, secret) => {
        if (!payload || !signature || !secret) return false;
        const bodyStr = typeof payload === 'string' ? payload : JSON.stringify(payload);
        const computed = crypto.createHmac('sha256', secret).update(bodyStr).digest('hex');
        try {
          return crypto.timingSafeEqual(Buffer.from(signature, 'hex'), Buffer.from(computed, 'hex'));
        } catch {
          return false;
        }
      },

      simulateTestDispatch: async ({ applicationId = null, eventType = 'test.ping', customPayload = null, secret = 'sdk_test_secret' } = {}) => {
        return this._request('/v1/developer/webhooks/test-dispatch', {
          method: 'POST',
          body: { applicationId, eventType, customPayload, secret },
        });
      },
    };
  }
}

