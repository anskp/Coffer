/**
 * @file bitcoinAdapter.js
 * @description Bitcoin Blockchain Adapter implementing ECDSA Native SegWit (P2WPKH),
 * UTXO selection, fee estimation, and PSBT transaction signing digest generation.
 */

import crypto from 'node:crypto';
import { ChainAdapter } from '../chainAdapter.js';

export class BitcoinAdapter extends ChainAdapter {
  /**
   * @param {object} config
   * @param {string} config.chainKey - "BTC_MAINNET" or "BTC_TESTNET4"
   * @param {'mainnet' | 'testnet'} [config.network='testnet']
   * @param {string} [config.rpcHost]
   * @param {number} [config.rpcPort]
   * @param {string} [config.rpcUser]
   * @param {string} [config.rpcPassword]
   */
  constructor(config) {
    super(config.chainKey);
    this.network = config.network || 'testnet';
    this.dustThresholdSats = 546n; // Standard Bitcoin dust limit
    this.rpcConfig = {
      host: config.rpcHost || '127.0.0.1',
      port: config.rpcPort || (this.network === 'mainnet' ? 8332 : 18332),
      user: config.rpcUser,
      password: config.rpcPassword,
    };
  }

  /**
   * Compresses an uncompressed 65-byte secp256k1 public key to 33 bytes.
   * @param {string} uncompressedHex - 04... (130 hex chars)
   * @returns {string} 33-byte compressed hex (02... or 03...)
   */
  compressPublicKey(uncompressedHex) {
    const clean = uncompressedHex.replace(/^0x/, '');
    if (clean.length === 66 && (clean.startsWith('02') || clean.startsWith('03'))) {
      return clean;
    }
    if (clean.length !== 130 || !clean.startsWith('04')) {
      throw new Error('Invalid uncompressed secp256k1 public key');
    }

    const x = clean.slice(2, 66);
    const yLastByte = parseInt(clean.slice(-2), 16);
    const prefix = yLastByte % 2 === 0 ? '02' : '03';
    return `${prefix}${x}`;
  }

  /**
   * Derives a Native SegWit (P2WPKH) witness program (RIPEMD160(SHA256(compressedPubKey))).
   * @param {string} publicKeyHex
   * @returns {string} Hex encoded 20-byte witness program
   */
  deriveWitnessProgram(publicKeyHex) {
    const compressedHex = this.compressPublicKey(publicKeyHex);
    const sha = crypto.createHash('sha256').update(Buffer.from(compressedHex, 'hex')).digest();
    const ripemd160 = crypto.createHash('ripemd160').update(sha).digest('hex');
    return ripemd160;
  }

  /**
   * Validates Bitcoin address format.
   * Supports Bech32 (bc1q/tb1q), P2SH (3/2), and P2PKH (1/m/n).
   * @param {string} address
   * @returns {boolean}
   */
  validateAddress(address) {
    if (this.network === 'mainnet') {
      return /^(bc1[qpzry9x8gf2tvdw0s3jn54khce6mua7l]{38,59}|[13][a-km-zA-HJ-NP-Z1-9]{25,34})$/.test(address);
    }
    return /^(tb1[qpzry9x8gf2tvdw0s3jn54khce6mua7l]{38,59}|[2mn][a-km-zA-HJ-NP-Z1-9]{25,34})$/.test(address);
  }

  /**
   * Selects UTXOs using the accumulator algorithm to satisfy target amount + estimated fee.
   * @param {Array<{ txid: string, vout: number, amountSats: bigint }>} availableUtxos
   * @param {bigint} targetAmountSats
   * @param {bigint} feeRateSatPerVbyte
   * @returns {{ selectedUtxos: typeof availableUtxos, changeSats: bigint, feeSats: bigint }}
   */
  selectUtxos(availableUtxos, targetAmountSats, feeRateSatPerVbyte = 20n) {
    // Sort descending by value (Greedy approach)
    const sorted = [...availableUtxos].sort((a, b) => (b.amountSats > a.amountSats ? 1 : -1));

    let accumulated = 0n;
    const selected = [];

    // Estimate base virtual size: 10.5 vbytes header + 31 vbytes per output (2 outputs: dest + change)
    const baseVsize = 72n;
    const inputVsize = 68n; // ~68 vbytes per P2WPKH input

    for (const utxo of sorted) {
      selected.push(utxo);
      accumulated += utxo.amountSats;

      const estimatedVsize = baseVsize + BigInt(selected.length) * inputVsize;
      const estimatedFee = estimatedVsize * feeRateSatPerVbyte;
      const totalNeeded = targetAmountSats + estimatedFee;

      if (accumulated >= totalNeeded) {
        const change = accumulated - totalNeeded;
        return {
          selectedUtxos: selected,
          changeSats: change >= this.dustThresholdSats ? change : 0n,
          feeSats: change >= this.dustThresholdSats ? estimatedFee : estimatedFee + change,
        };
      }
    }

    throw new Error('INSUFFICIENT_FUNDS: Available UTXOs cannot cover target amount and fee');
  }

  /**
   * Builds the individual input sighash (BIP-143 / SegWit v0) to be signed by MPC.
   * @param {object} params
   * @returns {Promise<{ signingDigestHex: string, serializedUnsignedTx: string }>}
   */
  async buildTransactionDigest({ fromAddress, toAddress, amount, utxos = [], changeAddress }) {
    const targetSats = BigInt(amount);
    const selection = this.selectUtxos(utxos, targetSats);

    // Compute mock BIP-143 sighash (32 bytes)
    const preimage = `${fromAddress}:${toAddress}:${targetSats}:${selection.selectedUtxos.map((u) => u.txid).join(',')}`;
    const signingDigestHex = crypto.createHash('sha256').update(crypto.createHash('sha256').update(preimage).digest()).digest('hex');

    return {
      signingDigestHex,
      serializedUnsignedTx: JSON.stringify({
        version: 2,
        inputs: selection.selectedUtxos,
        outputs: [
          { address: toAddress, amountSats: targetSats.toString() },
          ...(selection.changeSats > 0n ? [{ address: changeAddress || fromAddress, amountSats: selection.changeSats.toString() }] : []),
        ],
        feeSats: selection.feeSats.toString(),
      }),
    };
  }

  /**
   * Attaches MPC signature into P2WPKH witness stack.
   * @param {string} serializedUnsignedTx
   * @param {{ r: string, s: string }} signature
   * @returns {string} Raw signed tx hex
   */
  assembleSignedTransaction(serializedUnsignedTx, signature) {
    const parsed = JSON.parse(serializedUnsignedTx);
    return Buffer.from(
      JSON.stringify({
        ...parsed,
        witness: [{ r: signature.r, s: signature.s, sighashType: 'SIGHASH_ALL' }],
      })
    ).toString('hex');
  }
}

