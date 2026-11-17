/**
 * @file utils/formatters.js
 * @description Robust formatting utilities for cryptocurrency atomic units and institutional financial numbers.
 */

/**
 * Formats atomic cryptographic units (wei, satoshis, lamports, sun) or pre-formatted decimal strings
 * into a clean human-readable representation with appropriate decimal places.
 *
 * @param {string|number|bigint} amount - The amount to format
 * @param {string} [assetId='ETH'] - Asset symbol (ETH, BTC, SOL, TRX, USDC, USDT, etc.)
 * @param {number} [maxDecimals=4] - Maximum decimal places to display
 * @returns {string} Formatted decimal string
 */
export function formatBalance(amount, assetId = 'ETH', maxDecimals = 4) {
  if (amount === undefined || amount === null || amount === '') return '0.00';
  const str = String(amount).trim();
  if (str === '0' || str === '0.0' || str === '0.00') return '0.00';

  const sym = (assetId || '').toUpperCase();

  // If amount already has a decimal point, format as standard number
  if (str.includes('.')) {
    const num = parseFloat(str);
    if (isNaN(num)) return '0.00';
    return num.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: maxDecimals,
    });
  }

  // Determine decimals based on asset symbol
  let decimals = 18;
  if (sym.includes('BTC')) {
    decimals = 8;
  } else if (sym.includes('SOL')) {
    decimals = 9;
  } else if (sym.includes('TRX') || sym === 'USDC' || sym === 'USDT') {
    decimals = 6;
  } else if (sym.includes('ETH') || sym.includes('BNB') || sym.includes('POL') || sym.includes('MATIC')) {
    decimals = 18;
  }

  try {
    const raw = BigInt(str);
    if (raw === 0n) return '0.00';

    const divisor = 10n ** BigInt(decimals);
    const whole = raw / divisor;
    const remainder = raw % divisor;

    if (remainder === 0n) {
      return whole.toString() + '.00';
    }

    const fracStr = remainder.toString().padStart(decimals, '0');
    // Take up to maxDecimals, trimming trailing zeroes but keeping at least 2 decimal places
    const trimmedFrac = fracStr.slice(0, maxDecimals).replace(/0+$/, '').padEnd(2, '0');
    return `${whole.toString()}.${trimmedFrac}`;
  } catch {
    const num = parseFloat(str) / Math.pow(10, decimals);
    if (isNaN(num)) return '0.00';
    return num.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: maxDecimals,
    });
  }
}

/**
 * Format currency in USD with commas
 */
export function formatUSD(amount) {
  const num = parseFloat(amount) || 0;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
}

