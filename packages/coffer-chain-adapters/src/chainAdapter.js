/**
 * @file chainAdapter.js
 * @description Abstract base class defining COFFER's Blockchain Adapter interface.
 */

export class ChainAdapter {
  /**
   * @param {string} chainKey - Canonical chain identifier (e.g. "ETH_SEPOLIA", "BTC_MAINNET")
   */
  constructor(chainKey) {
    if (!chainKey) {
      throw new Error('chainKey is required');
    }
    this.chainKey = chainKey;
  }

  /**
   * Derives a canonical blockchain public address from an uncompressed public key.
   * @param {string} publicKeyHex - Hex-encoded uncompressed public key
   * @returns {string} Formatted address
   */
  deriveAddress(publicKeyHex) {
    throw new Error('ChainAdapter.deriveAddress must be implemented');
  }

  /**
   * Validates address format and checksum.
   * @param {string} address
   * @returns {boolean}
   */
  validateAddress(address) {
    throw new Error('ChainAdapter.validateAddress must be implemented');
  }

  /**
   * Constructs an unsigned transaction intent and returns the 32-byte digest to be signed by MPC.
   * @param {object} params
   * @param {string} params.fromAddress
   * @param {string} params.toAddress
   * @param {string} params.amount - Base units integer string
   * @param {string} [params.tokenContract]
   * @param {bigint|number} [params.nonce]
   * @param {object} [params.feeConfig]
   * @returns {Promise<{ signingDigestHex: string, serializedUnsignedTx: string }>}
   */
  async buildTransactionDigest(params) {
    throw new Error('ChainAdapter.buildTransactionDigest must be implemented');
  }

  /**
   * Serializes a signed transaction ready for broadcast by assembling the signature and unsigned payload.
   * @param {string} serializedUnsignedTx
   * @param {{ r: string, s: string, v: number }} signature
   * @returns {string} Serialized raw transaction hex (0x-prefixed)
   */
  assembleSignedTransaction(serializedUnsignedTx, signature) {
    throw new Error('ChainAdapter.assembleSignedTransaction must be implemented');
  }

  /**
   * Broadcasts the signed transaction hex to the configured RPC node.
   * @param {string} rawTxSignedHex
   * @returns {Promise<{ txHash: string }>}
   */
  async broadcastTransaction(rawTxSignedHex) {
    throw new Error('ChainAdapter.broadcastTransaction must be implemented');
  }

  /**
   * Queries status and confirmation depth of an on-chain transaction.
   * @param {string} txHash
   * @returns {Promise<{ status: 'PENDING' | 'CONFIRMED' | 'FAILED' | 'UNKNOWN', confirmations: number, blockNumber?: bigint }>}
   */
  async getTransactionStatus(txHash) {
    throw new Error('ChainAdapter.getTransactionStatus must be implemented');
  }
}

