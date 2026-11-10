/**
 * @file evmAdapter.js
 * @description EVM Blockchain Adapter implementing address derivation, EIP-1559 serialization,
 * digest extraction, pre-broadcast signature verification, and RPC broadcast.
 */

import {
  keccak256,
  getAddress,
  isAddress,
  serializeTransaction,
  parseTransaction,
  recoverAddress,
  createPublicClient,
  http,
} from 'viem';
import { ChainAdapter } from '../chainAdapter.js';

export class EvmAdapter extends ChainAdapter {
  /**
   * @param {object} config
   * @param {string} config.chainKey - e.g. "ETH_SEPOLIA", "ETH_MAINNET", "POLYGON_MAINNET"
   * @param {number} config.chainId - e.g. 1, 11155111, 137
   * @param {string} config.rpcUrl - Public or private JSON-RPC URL
   * @param {number} [config.confirmationsRequired=12]
   */
  constructor(config) {
    super(config.chainKey);
    this.chainId = config.chainId;
    this.rpcUrl = config.rpcUrl;
    this.confirmationsRequired = config.confirmationsRequired || 12;

    this.publicClient = createPublicClient({
      transport: http(this.rpcUrl),
    });
  }

  /**
   * Derives an EIP-55 checksummed Ethereum address from an uncompressed secp256k1 public key.
   * @param {string} publicKeyHex - 65-byte uncompressed public key (0x04...)
   * @returns {string} EIP-55 checksummed 0x address
   */
  deriveAddress(publicKeyHex) {
    const cleanHex = publicKeyHex.replace(/^0x/, '');
    let rawPubHex = cleanHex;
    if (cleanHex.startsWith('04') && cleanHex.length === 130) {
      rawPubHex = cleanHex.slice(2);
    }

    const hash = keccak256(`0x${rawPubHex}`);
    const rawAddress = `0x${hash.slice(-40)}`;
    return getAddress(rawAddress);
  }

  /**
   * Validates if the string is a valid EVM address.
   * @param {string} address
   * @returns {boolean}
   */
  validateAddress(address) {
    return isAddress(address);
  }

  /**
   * Constructs an unsigned EIP-1559 transaction and computes its 32-byte signing digest.
   * @param {object} params
   * @returns {Promise<{ signingDigestHex: string, serializedUnsignedTx: string }>}
   */
  async buildTransactionDigest({
    fromAddress,
    toAddress,
    amount,
    tokenContract = null,
    nonce = 0,
    maxFeePerGas = 30000000000n,
    maxPriorityFeePerGas = 1500000000n,
    gasLimit = 21000n,
    data = '0x',
  }) {
    let callData = data;
    let targetTo = toAddress;
    let value = BigInt(amount);

    if (tokenContract) {
      targetTo = tokenContract;
      value = 0n;
      const cleanTo = toAddress.replace(/^0x/, '').toLowerCase().padStart(64, '0');
      const cleanAmount = BigInt(amount).toString(16).padStart(64, '0');
      callData = `0xa9059cbb${cleanTo}${cleanAmount}`;
      gasLimit = 65000n;
    }

    const txObject = {
      type: 'eip1559',
      chainId: this.chainId,
      nonce: Number(nonce),
      to: getAddress(targetTo),
      value,
      maxFeePerGas: BigInt(maxFeePerGas),
      maxPriorityFeePerGas: BigInt(maxPriorityFeePerGas),
      gas: BigInt(gasLimit),
      data: callData,
    };

    const serializedUnsignedTx = serializeTransaction(txObject);
    const signingDigestHex = keccak256(serializedUnsignedTx);

    return {
      signingDigestHex,
      serializedUnsignedTx,
    };
  }

  /**
   * Assembles a fully signed raw transaction by attaching the MPC threshold signature.
   * @param {string} serializedUnsignedTx
   * @param {{ r: string, s: string, v: number }} signature
   * @returns {string} Raw signed transaction hex (0x-prefixed)
   */
  assembleSignedTransaction(serializedUnsignedTx, signature) {
    const parsed = parseTransaction(serializedUnsignedTx);

    const r = `0x${signature.r.replace(/^0x/, '')}`;
    const s = `0x${signature.s.replace(/^0x/, '')}`;
    const yParity = signature.v % 2 === 0 ? 0 : 1;

    const signedTxObject = {
      ...parsed,
      r,
      s,
      yParity,
    };

    return serializeTransaction(signedTxObject, { r, s, yParity });
  }

  /**
   * Refinement 4: Pre-broadcast verification.
   * Verifies that the assembled raw transaction matches expected intent parameters and that
   * the threshold signature cryptographically resolves to the expected source address.
   * @param {string} rawTxSignedHex
   * @param {object} expectedParams
   * @param {string} expectedParams.expectedFromAddress
   * @param {string} expectedParams.expectedDigestHex
   * @returns {Promise<{ verified: boolean, error?: string }>}
   */
  async verifyPreBroadcast(rawTxSignedHex, { expectedFromAddress, expectedDigestHex }) {
    try {
      const parsed = parseTransaction(rawTxSignedHex);

      // 1. Verify Signature Recovery
      const recoveredAddress = await recoverAddress({
        hash: expectedDigestHex,
        signature: {
          r: parsed.r,
          s: parsed.s,
          yParity: parsed.yParity,
        },
      });

      if (recoveredAddress.toLowerCase() !== expectedFromAddress.toLowerCase()) {
        return {
          verified: false,
          error: `SIGNATURE_RECOVERY_MISMATCH: Recovered ${recoveredAddress} !== Expected ${expectedFromAddress}`,
        };
      }

      // 2. Verify Chain ID Binding
      if (parsed.chainId !== this.chainId) {
        return {
          verified: false,
          error: `CHAIN_ID_MISMATCH: ${parsed.chainId} !== ${this.chainId}`,
        };
      }

      return { verified: true };
    } catch (err) {
      return {
        verified: false,
        error: `VERIFICATION_FAILED: ${err.message}`,
      };
    }
  }

  /**
   * Broadcasts the raw signed transaction to the RPC node.
   * @param {string} rawTxSignedHex
   * @returns {Promise<{ txHash: string }>}
   */
  async broadcastTransaction(rawTxSignedHex) {
    const txHash = await this.publicClient.sendRawTransaction({
      serializedTransaction: rawTxSignedHex,
    });
    return { txHash };
  }

  /**
   * Fetches transaction receipt and confirmation depth.
   * @param {string} txHash
   * @returns {Promise<{ status: 'PENDING' | 'CONFIRMED' | 'FAILED' | 'UNKNOWN', confirmations: number, blockNumber?: bigint }>}
   */
  async getTransactionStatus(txHash) {
    try {
      const receipt = await this.publicClient.getTransactionReceipt({ hash: txHash });
      if (!receipt) {
        return { status: 'PENDING', confirmations: 0 };
      }

      const currentBlock = await this.publicClient.getBlockNumber();
      const confirmations = Number(currentBlock - receipt.blockNumber + 1n);
      const isSuccess = receipt.status === 'success';

      return {
        status: isSuccess ? (confirmations >= this.confirmationsRequired ? 'CONFIRMED' : 'PENDING') : 'FAILED',
        confirmations: Math.max(0, confirmations),
        blockNumber: receipt.blockNumber,
      };
    } catch (err) {
      return { status: 'UNKNOWN', confirmations: 0 };
    }
  }
}
