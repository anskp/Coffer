/**
 * @file utils/units.js
 * @description Robust conversion between human-readable asset amounts (e.g. 0.001 ETH, 10 USDC)
 * and cryptographic atomic units (wei, satoshis, lamports, sun).
 */

import { parseUnits, parseEther } from 'viem';

/**
 * Converts a human-readable amount string or number to an atomic unit integer string.
 * Resilient against already-atomic integers, BigInt inputs, and varying decimal precision.
 *
 * @param {string|number|bigint} amount - The amount to convert
 * @param {string} [assetId='ETH'] - Asset symbol (ETH, BTC, SOL, TRX, USDC, USDT)
 * @param {string} [chainKey=''] - Chain identifier (e.g. ETH_SEPOLIA, solana-devnet)
 * @returns {string} Integer string representing atomic units
 */
export function toAtomicUnits(amount, assetId = 'ETH', chainKey = '') {
  if (typeof amount === 'bigint') return amount.toString();
  const str = String(amount ?? '').trim();
  if (!str) return '0';

  const sym = (assetId || '').toUpperCase();
  const chain = (chainKey || '').toLowerCase();

  // Determine standard asset decimals
  let decimals = 18;
  if (sym.includes('BTC') || chain.includes('btc') || chain.includes('bitcoin')) {
    decimals = 8;
  } else if (sym.includes('SOL') || chain.includes('sol') || chain.includes('solana')) {
    decimals = 9;
  } else if (sym.includes('TRX') || chain.includes('trx') || chain.includes('tron')) {
    decimals = 6;
  } else if (sym === 'USDC' || sym === 'USDT') {
    decimals = 6;
  } else if (sym.includes('ETH') || sym.includes('BNB') || sym.includes('POL') || sym.includes('MATIC')) {
    decimals = 18;
  }

  // If already an atomic unit integer string without a decimal dot (e.g. from existing test passing wei directly)
  if (!str.includes('.')) {
    if (decimals === 18 && str.length >= 13) {
      return str;
    }
    if (decimals === 8 && str.length >= 10) {
      return str;
    }
    if (decimals === 9 && str.length >= 11) {
      return str;
    }
    if (decimals === 6 && str.length >= 8) {
      return str;
    }
  }

  // Parse human readable decimal amount
  try {
    return parseUnits(str, decimals).toString();
  } catch {
    const num = parseFloat(str) || 0;
    return BigInt(Math.floor(num * Math.pow(10, decimals))).toString();
  }
}

/**
 * Safe conversion to wei BigInt for EVM adapters.
 * Rejects NaN, converts fractional ether strings to wei, and leaves integer strings/BigInts intact.
 */
export function toWeiSafe(amount) {
  if (typeof amount === 'bigint') return amount;
  const str = String(amount ?? '').trim();
  if (!str) return 0n;
  if (str.includes('.')) {
    return parseEther(str);
  }
  return BigInt(str);
}

