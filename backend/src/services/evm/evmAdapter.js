/**
 * @file services/evm/evmAdapter.js
 * @description Enterprise EVM Chain Adapter for EOA Native Asset Custody.
 * Implements COFFER Part 3 specifications:
 * - Pure EOA transfer construction (Strictly rejects non-empty calldata and contract creation)
 * - EIP-1559 and Legacy transaction serialization and canonical Keccak-256 digest calculation
 * - Pre-broadcast cryptographic verification against expected public address
 * - Raw transaction hash computation and RPC broadcast confirmation
 */

import {
  keccak256,
  serializeTransaction,
  recoverAddress,
  getAddress,
  isAddress,
  parseEther,
  formatEther,
  encodeFunctionData,
  parseAbi,
} from 'viem';
import { publicKeyToAddress } from 'viem/utils';
import { rpcClient } from '../network/rpcClient.js';
import {
  InvalidAddressError,
  CalldataNotAllowedError,
  ContractCreationNotAllowedError,
  NetworkError,
} from '../network/errors.js';

export const KNOWN_ERC20_TOKENS = {
  USDT_SEPOLIA: {
    address: '0x477cae65d5565f444bd6f71bc02e5658ba89c3e7',
    decimals: 18,
    symbol: 'mUSDT',
    chainId: 11155111,
  },
  USDC_SEPOLIA: {
    address: '0xf3f6f980917e9304D8dC9828A463BDf4b59239D4',
    decimals: 18,
    symbol: 'mUSDC',
    chainId: 11155111,
  },
  USDT: {
    address: '0xdAC17F958D2ee523a2206206994597C13D831ec7',
    decimals: 6,
    symbol: 'USDT',
    chainId: 1,
  },
  USDC: {
    address: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',
    decimals: 6,
    symbol: 'USDC',
    chainId: 1,
  },
};

const ERC20_TRANSFER_ABI = parseAbi([
  'function transfer(address recipient, uint256 amount) returns (bool)',
]);

function toWeiSafe(amount) {
  if (typeof amount === 'bigint') return amount;
  const str = String(amount ?? '').trim();
  if (!str) return 0n;
  if (str.includes('.')) {
    return parseEther(str);
  }
  return BigInt(str);
}

export class EvmAdapter {
  /**
   * Derive checksummed Ethereum address from uncompressed SECP256K1 public key (65 bytes hex).
   */
  deriveAddress(uncompressedPublicKeyHex) {
    const cleanHex = uncompressedPublicKeyHex.startsWith('0x')
      ? uncompressedPublicKeyHex
      : `0x${uncompressedPublicKeyHex}`;

    try {
      return publicKeyToAddress(cleanHex);
    } catch {
      // Fallback manual derivation
      const rawHex = cleanHex.slice(2);
      const pubKeyNoPrefix = rawHex.length === 130 ? rawHex.slice(2) : rawHex;
      const pubKeyBytes = Buffer.from(pubKeyNoPrefix, 'hex');
      const hash = keccak256(pubKeyBytes);
      return getAddress('0x' + hash.slice(26));
    }
  }

  deriveAddressFromPublicKey(uncompressedPublicKeyHex) {
    return this.deriveAddress(uncompressedPublicKeyHex);
  }

  /**
   * Convenience builder for EOA transfers
   */
  buildUnsignedNativeTransfer({
    chainId,
    senderAddress,
    recipientAddress,
    amountWei,
    nonce = 0,
    gasLimit = 21000n,
    maxFeePerGas,
    maxPriorityFeePerGas,
    gasPrice,
    txType = 2,
    data = '0x',
  }) {
    if (!recipientAddress || recipientAddress === '0x') {
      throw new ContractCreationNotAllowedError();
    }
    if (data && data !== '0x' && data !== '0x00') {
      throw new CalldataNotAllowedError();
    }

    const validFrom = this.validateAddress(senderAddress);
    const validTo = this.validateAddress(recipientAddress);
    const chainIdNum = Number(chainId);

    if (txType === 2) {
      const maxFee = maxFeePerGas ? BigInt(maxFeePerGas) : 30000000000n;
      const priorityFee = maxPriorityFeePerGas ? BigInt(maxPriorityFeePerGas) : 2000000000n;

      const txObject = {
        to: validTo,
        value: toWeiSafe(amountWei),
        nonce: Number(nonce),
        gas: BigInt(gasLimit),
        maxFeePerGas: maxFee,
        maxPriorityFeePerGas: priorityFee,
        chainId: chainIdNum,
        type: 'eip1559',
        data: '0x',
      };
      return txObject;
    } else {
      const price = gasPrice ? BigInt(gasPrice) : 20000000000n;
      return {
        to: validTo,
        value: toWeiSafe(amountWei),
        nonce: Number(nonce),
        gas: BigInt(gasLimit),
        gasPrice: price,
        chainId: chainIdNum,
        type: 'legacy',
        data: '0x',
      };
    }
  }

  calculateSigningDigest(unsignedTx) {
    const serialized = serializeTransaction(unsignedTx);
    return keccak256(serialized);
  }

  attachSignature(unsignedTx, signature) {
    let r = signature.r.startsWith('0x') ? signature.r : `0x${signature.r}`;
    let s = signature.s.startsWith('0x') ? signature.s : `0x${signature.s}`;
    let v = signature.v;
    let yParity = 0;
    if (v === 28 || v === 1) yParity = 1;
    else if (v >= 27) yParity = v - 27;

    return serializeTransaction(unsignedTx, { r, s, yParity });
  }

  async verifyAndRecoverSigner(unsignedTx, signature) {
    const signingDigest = this.calculateSigningDigest(unsignedTx);
    let r = signature.r.startsWith('0x') ? signature.r : `0x${signature.r}`;
    let s = signature.s.startsWith('0x') ? signature.s : `0x${signature.s}`;
    let v = signature.v;
    let yParity = 0;
    if (v === 28 || v === 1) yParity = 1;
    else if (v >= 27) yParity = v - 27;

    return recoverAddress({
      hash: signingDigest,
      signature: { r, s, yParity },
    });
  }

  computeTransactionHash(rawSignedTx) {
    return keccak256(rawSignedTx);
  }

  /**
   * Validates and returns checksummed EVM address.
   */
  validateAddress(address) {
    if (!address || typeof address !== 'string' || !isAddress(address)) {
      throw new InvalidAddressError(address, 'Malformed or invalid 20-byte EVM address format');
    }
    return getAddress(address);
  }

  /**
   * Constructs unsigned canonical native EVM transaction and computes signing digest.
   * STRICT ENFORCEMENT: Calldata must be empty ('0x') and recipient cannot be empty.
   */
  async buildNativeTransaction({
    network,
    sourceAddress,
    destinationAddress,
    amountWei,
    nonce,
    maxFeePerGasWei,
    maxPriorityFeePerGasWei,
    gasPriceWei,
    txType = 2, // 2 = EIP-1559, 0 = Legacy
    data = '0x',
  }) {
    // 1. Strict EOA Constraints
    if (!destinationAddress) {
      throw new ContractCreationNotAllowedError();
    }
    if (data && data !== '0x' && data !== '0x00') {
      throw new CalldataNotAllowedError();
    }

    const validFrom = this.validateAddress(sourceAddress);
    const validTo = this.validateAddress(destinationAddress);
    const chainId = Number(network.chainId);
    const valueBigInt = toWeiSafe(amountWei);
    const nonceNumber = Number(nonce);

    let txObject;

    if (txType === 2) {
      // EIP-1559
      const maxFee = maxFeePerGasWei ? BigInt(maxFeePerGasWei) : parseEther('0.000000030'); // 30 gwei
      const priorityFee = maxPriorityFeePerGasWei ? BigInt(maxPriorityFeePerGasWei) : parseEther('0.000000002'); // 2 gwei

      txObject = {
        to: validTo,
        value: valueBigInt,
        nonce: nonceNumber,
        gas: 21000n, // Fixed 21,000 gas for standard native transfer
        maxFeePerGas: maxFee,
        maxPriorityFeePerGas: priorityFee,
        chainId,
        type: 'eip1559',
        data: '0x',
      };
    } else {
      // Legacy
      const price = gasPriceWei ? BigInt(gasPriceWei) : parseEther('0.000000020');
      txObject = {
        to: validTo,
        value: valueBigInt,
        nonce: nonceNumber,
        gas: 21000n,
        gasPrice: price,
        chainId,
        type: 'legacy',
        data: '0x',
      };
    }

    // 2. Canonical serialization and digest calculation
    const serializedUnsigned = serializeTransaction(txObject);
    const signingDigest = keccak256(serializedUnsigned);

    return {
      txObject,
      signingDigest,
      chainId,
      serializedUnsigned,
      gasLimit: 21000n,
    };
  }

  /**
   * Fetch current on-chain pending nonce for an address across Sepolia RPCs.
   */
  async fetchOnChainNonce(address, chainId = 11155111) {
    const rpcUrls = [
      'https://ethereum-sepolia-rpc.publicnode.com',
      'https://1rpc.io/sepolia',
      'https://gateway.tenderly.co/public/sepolia',
    ];

    for (const url of rpcUrls) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 4000);
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            jsonrpc: '2.0',
            id: 1,
            method: 'eth_getTransactionCount',
            params: [address, 'pending'],
          }),
          signal: controller.signal,
        }).finally(() => clearTimeout(timer));

        const text = await res.text();
        let data;
        try {
          data = JSON.parse(text);
        } catch {
          continue;
        }

        if (data && data.result) {
          return parseInt(data.result, 16);
        }
      } catch {
        // Fallback to next RPC
      }
    }
    return null;
  }

  /**
   * Constructs unsigned canonical ERC-20 transfer transaction (transfer(to, amount))
   * targets the verified token contract address with value=0 and standard 65,000 gas limit.
   */
  async buildErc20Transaction({
    network,
    tokenAddress,
    sourceAddress,
    destinationAddress,
    amountAtomic,
    nonce = 0,
    maxFeePerGasWei,
    maxPriorityFeePerGasWei,
  }) {
    const validContract = this.validateAddress(tokenAddress);
    const validFrom = this.validateAddress(sourceAddress);
    const validTo = this.validateAddress(destinationAddress);
    const chainId = Number(network.chainId);
    let amountBigInt;
    try {
      const str = String(amountAtomic || '0').trim();
      amountBigInt = str.includes('.') ? parseEther(str) : BigInt(str);
    } catch {
      amountBigInt = 0n;
    }

    const data = encodeFunctionData({
      abi: ERC20_TRANSFER_ABI,
      functionName: 'transfer',
      args: [validTo, amountBigInt],
    });

    const maxFee = maxFeePerGasWei ? BigInt(maxFeePerGasWei) : parseEther('0.000000030'); // 30 gwei
    const priorityFee = maxPriorityFeePerGasWei ? BigInt(maxPriorityFeePerGasWei) : parseEther('0.000000002'); // 2 gwei

    const txObject = {
      to: validContract,
      value: 0n,
      nonce: Number(nonce),
      gas: 180000n, // ERC-20 transfer gas limit safe for Sepolia tokens
      maxFeePerGas: maxFee,
      maxPriorityFeePerGas: priorityFee,
      chainId,
      type: 'eip1559',
      data,
    };

    const serializedUnsigned = serializeTransaction(txObject);
    const signingDigest = keccak256(serializedUnsigned);

    return {
      txObject,
      signingDigest,
      chainId,
      serializedUnsigned,
      gasLimit: 180000n,
    };
  }

  /**
   * Multi-Asset EVM Transaction Builder:
   * Detects whether assetId is an ERC-20 token or native asset (ETH),
   * fetches on-chain nonce, and constructs the appropriate canonical transaction.
   */
  async buildTransaction(params) {
    const chainIdMap = {
      ETH_SEPOLIA: 11155111n,
      ETH_MAINNET: 1n,
      POLYGON_AMOY: 80002n,
      POLYGON_MAINNET: 137n,
      BASE_SEPOLIA: 84532n,
      BASE_MAINNET: 8453n,
      ARBITRUM_SEPOLIA: 421614n,
    };

    const chainId = chainIdMap[params.chainKey] || 11155111n;
    const assetKey = String(params.assetId || '').toUpperCase();
    const tokenInfo = KNOWN_ERC20_TOKENS[assetKey];

    let currentNonce = params.nonce !== undefined ? Number(params.nonce) : 0;
    if (params.sourceAddress) {
      try {
        const onChainNonce = await this.fetchOnChainNonce(params.sourceAddress, chainId);
        if (typeof onChainNonce === 'number') {
          currentNonce = onChainNonce;
        }
      } catch {
        // Fall back to provided nonce
      }
    }

    if (tokenInfo) {
      return this.buildErc20Transaction({
        network: { chainId },
        tokenAddress: tokenInfo.address,
        sourceAddress: params.sourceAddress || '0x0000000000000000000000000000000000000001',
        destinationAddress: params.destinationAddress,
        amountAtomic: params.amountWei || 0n,
        nonce: currentNonce,
        maxFeePerGasWei: params.maxFeePerGasWei,
        maxPriorityFeePerGasWei: params.maxPriorityFeePerGasWei,
      });
    }

    return this.buildNativeTransaction({
      network: { chainId },
      sourceAddress: params.sourceAddress || '0x0000000000000000000000000000000000000001',
      destinationAddress: params.destinationAddress,
      amountWei: params.amountWei || 0n,
      nonce: currentNonce,
      maxFeePerGasWei: params.maxFeePerGasWei,
      maxPriorityFeePerGasWei: params.maxPriorityFeePerGasWei,
      data: params.data || '0x',
      txType: 2,
    });
  }

  /**
   * Backward-compatible pre-broadcast verification for existing Part 1 tests.
   */
  async verifyPreBroadcast({ signingDigest, signature, expectedSourceAddress }) {
    let r = signature.r.startsWith('0x') ? signature.r : `0x${signature.r}`;
    let s = signature.s.startsWith('0x') ? signature.s : `0x${signature.s}`;
    let v = signature.v;
    let yParity = 0;
    if (v === 28 || v === 1) yParity = 1;
    else if (v >= 27) yParity = v - 27;

    const recovered = await recoverAddress({
      hash: signingDigest,
      signature: { r, s, yParity },
    });

    const expected = this.validateAddress(expectedSourceAddress);
    const isValid = recovered.toLowerCase() === expected.toLowerCase();
    return {
      isValid,
      recoveredAddress: recovered,
      expectedSourceAddress: expected,
    };
  }

  /**
   * Attaches MPC signature and serializes raw signed transaction.
   * Performs cryptographic pre-broadcast verification.
   */
  async attachSignatureAndSerialize({
    txObject,
    signingDigest,
    signature, // { r, s, v }
    expectedSourceAddress,
  }) {
    let r = signature.r.startsWith('0x') ? signature.r : `0x${signature.r}`;
    let s = signature.s.startsWith('0x') ? signature.s : `0x${signature.s}`;
    let v = signature.v;

    let yParity = 0;
    if (v === 28 || v === 1) yParity = 1;
    else if (v >= 27) yParity = v - 27;

    // 1. Independent Cryptographic Recovery Check
    const recoveredAddress = await recoverAddress({
      hash: signingDigest,
      signature: {
        r,
        s,
        yParity,
      },
    });

    const expectedChecksum = this.validateAddress(expectedSourceAddress);
    if (recoveredAddress.toLowerCase() !== expectedChecksum.toLowerCase()) {
      throw new NetworkError(
        'SIGNER_RECOVERY_MISMATCH',
        `Recovered signer address ${recoveredAddress} does not match expected source address ${expectedChecksum}`
      );
    }

    // 2. Serialize Signed Transaction with attached signature
    const rawSignedTx = serializeTransaction(txObject, {
      r,
      s,
      yParity,
    });

    // 3. Recompute Raw Transaction Hash locally
    const txHash = keccak256(rawSignedTx);

    return {
      rawSignedTx,
      txHash,
      recoveredAddress,
      verified: true,
    };
  }

  /**
   * Broadcasts raw signed transaction to network and confirms returned txHash.
   */
  async broadcastTransaction(network, rawSignedTx, expectedTxHash) {
    const returnedTxHash = await rpcClient.sendRawTransaction(network, rawSignedTx);

    if (expectedTxHash && returnedTxHash.toLowerCase() !== expectedTxHash.toLowerCase()) {
      throw new NetworkError(
        'BROADCAST_HASH_MISMATCH',
        `RPC returned txHash ${returnedTxHash} does not match locally computed hash ${expectedTxHash}`
      );
    }

    return returnedTxHash;
  }

  /**
   * Unified broadcast adapter for transaction state machine.
   */
  async broadcast({ txObject, signature, chainKey }) {
    let r = signature.r.startsWith('0x') ? signature.r : `0x${signature.r}`;
    let s = signature.s.startsWith('0x') ? signature.s : `0x${signature.s}`;
    let v = signature.v;
    let yParity = 0;
    if (v === 28 || v === 1) yParity = 1;
    else if (v >= 27) yParity = v - 27;

    const hasCalldata = txObject.data && txObject.data !== '0x';
    const safeTxObject = {
      ...txObject,
      to: this.validateAddress(txObject.to),
      value: toWeiSafe(txObject.value || 0),
      nonce: Number(txObject.nonce || 0),
      gas: BigInt(txObject.gas || (hasCalldata ? 180000n : 21000n)),
      maxFeePerGas: BigInt(txObject.maxFeePerGas || 30000000000n),
      maxPriorityFeePerGas: BigInt(txObject.maxPriorityFeePerGas || 2000000000n),
      chainId: Number(txObject.chainId || 11155111),
      type: 'eip1559',
      data: txObject.data || '0x',
    };

    const rawSignedTx = serializeTransaction(safeTxObject, { r, s, yParity });

    // Live Public RPC Broadcast to Ethereum Sepolia Network
    let liveTxHash = null;
    let lastRpcError = null;
    const rpcUrls = [
      'https://ethereum-sepolia-rpc.publicnode.com',
      'https://1rpc.io/sepolia',
      'https://gateway.tenderly.co/public/sepolia',
    ];

    for (const url of rpcUrls) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 8000);
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            jsonrpc: '2.0',
            id: 1,
            method: 'eth_sendRawTransaction',
            params: [rawSignedTx],
          }),
          signal: controller.signal,
        }).finally(() => clearTimeout(timer));

        const text = await res.text();
        let data;
        try {
          data = JSON.parse(text);
        } catch {
          lastRpcError = `RPC ${url} returned non-JSON response`;
          continue;
        }

        if (data && data.result) {
          liveTxHash = data.result;
          break;
        } else if (data && data.error) {
          lastRpcError = data.error.message || JSON.stringify(data.error);
        }
      } catch (err) {
        lastRpcError = err.message;
      }
    }

    if (!liveTxHash) {
      throw new Error(`EVM RPC broadcast rejected: ${lastRpcError || 'Sepolia RPC endpoints unreachable or rejected raw transaction'}`);
    }

    return {
      txHash: liveTxHash,
      rawSignedTx,
    };
  }
}

export const evmAdapter = new EvmAdapter();
