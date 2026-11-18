/**
 * @file components/CryptoIcons.jsx
 * @description Centralized cryptocurrency and blockchain network icon system.
 * Uses real authentic PNG icons with smart fallback to clean symbol badges.
 */

import React, { useState } from 'react';

const ASSET_ICON_MAP = {
  ETH: '/icons/ethereum.png',
  WETH: '/icons/ethereum.png',
  BTC: '/icons/bitcoin.png',
  WBTC: '/icons/bitcoin.png',
  SOL: '/icons/solana.png',
  USDC: '/icons/usdc.png',
  USDT: '/icons/usdt.png',
  USDC_SEPOLIA: '/icons/usdc.png',
  USDT_SEPOLIA: '/icons/usdt.png',
  BNB: '/icons/bnb.png',
  BSC: '/icons/bnb.png',
  BINANCE: '/icons/bnb.png',
  TRX: '/icons/tron.png',
  MATIC: '/icons/polygon.png',
  POL: '/icons/polygon.png',
  AVAX: '/icons/avalanche.png',
  ARB: '/icons/arbitrum.png',
};

export function AssetIcon({ symbol = '', size = 26, className = '' }) {
  const [error, setError] = useState(false);
  const sym = (symbol || '').toUpperCase().trim();
  let iconSrc = ASSET_ICON_MAP[sym];

  // Pattern-based fallback if exact symbol variant is not directly in map
  if (!iconSrc) {
    if (sym.includes('USDC')) iconSrc = '/icons/usdc.png';
    else if (sym.includes('USDT')) iconSrc = '/icons/usdt.png';
    else if (sym.includes('ETH')) iconSrc = '/icons/ethereum.png';
    else if (sym.includes('BTC')) iconSrc = '/icons/bitcoin.png';
    else if (sym.includes('BNB') || sym.includes('BINANCE') || sym.includes('BSC')) iconSrc = '/icons/bnb.png';
    else if (sym.includes('SOL')) iconSrc = '/icons/solana.png';
    else if (sym.includes('POL') || sym.includes('MATIC')) iconSrc = '/icons/polygon.png';
    else if (sym.includes('TRX') || sym.includes('TRON')) iconSrc = '/icons/tron.png';
    else if (sym.includes('ARB')) iconSrc = '/icons/arbitrum.png';
    else if (sym.includes('AVAX')) iconSrc = '/icons/avalanche.png';
  }

  const px = `${size}px`;

  if (iconSrc && !error) {
    return (
      <img
        src={iconSrc}
        alt={sym}
        style={{ width: px, height: px }}
        className={`object-contain rounded-full shrink-0 select-none ${className}`}
        onError={() => setError(true)}
        draggable={false}
      />
    );
  }

  // Fallback badge if icon not in map or failed to load
  return (
    <div
      style={{ width: px, height: px }}
      className={`rounded-full bg-[#1E293B] text-white text-[10px] font-bold flex items-center justify-center shrink-0 uppercase tracking-tighter shadow-2xs select-none ${className}`}
    >
      {sym.slice(0, 3) || 'TOK'}
    </div>
  );
}

export function ChainIcon({ chainKey = '', size = 22, className = '' }) {
  const [error, setError] = useState(false);
  const key = (chainKey || '').toLowerCase();
  const px = `${size}px`;

  let iconSrc = null;
  if (key.includes('eth') || key.includes('sepolia') || key.includes('ethereum')) {
    iconSrc = '/icons/ethereum.png';
  } else if (key.includes('bnb') || key.includes('binance') || key.includes('bsc')) {
    iconSrc = '/icons/bnb.png';
  } else if (key.includes('btc') || key.includes('bitcoin')) {
    iconSrc = '/icons/bitcoin.png';
  } else if (key.includes('sol') || key.includes('solana')) {
    iconSrc = '/icons/solana.png';
  } else if (key.includes('polygon') || key.includes('matic') || key.includes('pol')) {
    iconSrc = '/icons/polygon.png';
  } else if (key.includes('trx') || key.includes('tron')) {
    iconSrc = '/icons/tron.png';
  } else if (key.includes('arbitrum') || key.includes('arb')) {
    iconSrc = '/icons/arbitrum.png';
  } else if (key.includes('avalanche') || key.includes('avax')) {
    iconSrc = '/icons/avalanche.png';
  }

  if (iconSrc && !error) {
    return (
      <img
        src={iconSrc}
        alt={chainKey}
        style={{ width: px, height: px }}
        className={`object-contain rounded-full shrink-0 select-none ${className}`}
        onError={() => setError(true)}
        draggable={false}
      />
    );
  }

  return (
    <div
      style={{ width: px, height: px }}
      className={`rounded-full bg-[#E2E8F0] text-[#475569] text-[9px] font-bold flex items-center justify-center shrink-0 uppercase shadow-2xs select-none ${className}`}
    >
      {key.slice(0, 3) || 'NET'}
    </div>
  );
}
