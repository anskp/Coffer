/**
 * @file services/signer/SignerProvider.js
 * @description Provider-neutral contract interface for COFFER MPC and Signing operations.
 */

import { OperationNotSupportedError } from './errors.js';

/**
 * @typedef {Object} CreateKeyInput
 * @property {string} operationId - Unique COFFER key generation operation ID
 * @property {string} [tenantId] - Owning tenant ID
 * @property {string} [workspaceId] - Owning workspace ID
 * @property {('SECP256K1'|'ED25519')} [curve] - Cryptographic curve (default SECP256K1)
 * @property {string} [clusterId] - Target MPC cluster ID
 * @property {number} [threshold] - Signing threshold (default 2)
 * @property {number} [totalShares] - Total participants (default 3)
 */

/**
 * @typedef {Object} CreateKeyOutput
 * @property {string} keyId - External provider key reference / wallet ID
 * @property {string} publicKey - Uncompressed hex-encoded public key
 * @property {string} [ecdsaPublicKey] - Hex-encoded secp256k1 public key
 * @property {string} [eddsaPublicKey] - Hex-encoded Ed25519 public key
 * @property {('SECP256K1'|'ED25519')} curve - Curve used
 * @property {number} threshold - Threshold required
 * @property {number} totalShares - Total shares
 * @property {string} status - Operational status (e.g. "ACTIVE")
 */

/**
 * @typedef {Object} SignDigestInput
 * @property {string} keyId - Provider key reference
 * @property {string} digest - 32-byte hexadecimal digest or message string
 * @property {('ECDSA'|'ED25519')} [algorithm] - Signing algorithm
 * @property {string} [operationId] - COFFER signing operation tracking ID
 * @property {string} [grantId] - Bound authorization grant ID
 */

/**
 * @typedef {Object} SignDigestOutput
 * @property {string} txId - Transaction / signing session reference ID
 * @property {string} signatureHex - Full serialized signature (r + s + v or Ed25519 sig)
 * @property {string} [r] - 32-byte R component in hex
 * @property {string} [s] - 32-byte S component in hex
 * @property {number} [v] - Recovery parameter (27 or 28 for EVM)
 * @property {number} [recoveryId] - Normalized recovery ID (0 or 1)
 */

/**
 * Abstract SignerProvider base class.
 */
export class SignerProvider {
  /**
   * Request a new distributed key from the MPC provider.
   * @param {CreateKeyInput} input
   * @returns {Promise<CreateKeyOutput>}
   */
  async createKey(input) {
    throw new Error('SignerProvider.createKey must be implemented by subclass');
  }

  /**
   * Derive a child public key if HD derivation is certified.
   * @param {Object} input
   * @returns {Promise<Object>}
   */
  async derivePublicKey(input) {
    throw new OperationNotSupportedError('derivePublicKey', 'HD child public key derivation is currently gated');
  }

  /**
   * Request a threshold signature for an authorized digest.
   * @param {SignDigestInput} input
   * @returns {Promise<SignDigestOutput>}
   */
  async signDigest(input) {
    throw new Error('SignerProvider.signDigest must be implemented by subclass');
  }

  /**
   * Query status of an asynchronous keygen or signing operation.
   * @param {string} operationId
   * @returns {Promise<{ status: string, details?: any }>}
   */
  async getOperationStatus(operationId) {
    throw new Error('SignerProvider.getOperationStatus must be implemented by subclass');
  }

  /**
   * Health check for adapter connectivity and cluster reachability.
   * @returns {Promise<{ status: string, cluster: string, nodes: number, quorum: string }>}
   */
  async healthCheck() {
    throw new Error('SignerProvider.healthCheck must be implemented by subclass');
  }

  /**
   * Reshare key shares across a new participant topology.
   * @param {Object} input
   * @returns {Promise<never>}
   */
  async reshareKey(input) {
    throw new OperationNotSupportedError('reshareKey', 'Dynamic group resharing is disabled by security policy');
  }
}

