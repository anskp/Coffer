/**
 * @file signerProvider.js
 * @description Abstract base class defining COFFER's SignerProvider interface.
 * Implemented by MpciumSignerAdapter and MockSignerAdapter.
 */

export class SignerProvider {
  /**
   * Generates a new threshold key reference via DKG ceremony.
   * @param {string} clusterId - Target MPC cluster ID
   * @param {'secp256k1' | 'ed25519'} curve - Cryptographic curve
   * @param {number} threshold - Minimum required signers (e.g. 2)
   * @param {number} totalShares - Total nodes in cluster (e.g. 3)
   * @returns {Promise<{ keyReferenceId: string, publicKeyHex: string, chainCodeHex?: string }>}
   */
  async createKey(clusterId, curve, threshold, totalShares) {
    throw new Error('SignerProvider.createKey must be implemented by adapter');
  }

  /**
   * Executes a threshold signing ceremony for an approved digest.
   * @param {object} authGrant - Verified policy-signed authorization grant
   * @param {string} keyReferenceId - MPC key identifier
   * @param {string} digestHex - 32-byte hash to sign (hex string)
   * @returns {Promise<{ r: string, s: string, v: number, rawSignatureHex: string }>}
   */
  async signDigest(authGrant, keyReferenceId, digestHex) {
    throw new Error('SignerProvider.signDigest must be implemented by adapter');
  }

  /**
   * Performs dynamic group resharing without changing the public key.
   * @param {string} keyReferenceId
   * @param {string[]} oldNodeIds
   * @param {string[]} newNodeIds
   * @param {number} newThreshold
   * @returns {Promise<boolean>}
   */
  async reshareKey(keyReferenceId, oldNodeIds, newNodeIds, newThreshold) {
    throw new Error('SignerProvider.reshareKey must be implemented by adapter');
  }

  /**
   * Returns cluster health, connectivity, and quorum availability.
   * @param {string} clusterId
   * @returns {Promise<{ status: 'HEALTHY' | 'DEGRADED' | 'UNAVAILABLE', quorumAvailable: boolean, activeNodes: string[] }>}
   */
  async getClusterHealth(clusterId) {
    throw new Error('SignerProvider.getClusterHealth must be implemented by adapter');
  }
}

