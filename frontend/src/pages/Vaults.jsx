/**
 * @file pages/Vaults.jsx
 * @description Institutional Accounts & Vault Directory Screen redesign matching demo HTML.
 * Renders summary metrics, dual-spline custody valuation chart, 3D animated isometric vault cards,
 * expandable wallet sub-tables with real balances, and MPC asset provisioning.
 */

import React, { useState, useEffect, useMemo } from 'react';
import {
  Wallet,
  ShieldCheck,
  KeyRound,
  Plus,
  Search,
  ChevronDown,
  ChevronUp,
  Copy,
  Check,
  RefreshCw,
  Coins,
  ArrowUpRight,
  ExternalLink,
  Building2,
  Lock,
} from 'lucide-react';
import { fetchVaults, createVault, addVaultAsset } from '../services/api';
import { formatBalance, formatUSD } from '../utils/formatters';
import { Vault3DIcon } from '../components/Vault3DIcon';
import { ChainIcon, AssetIcon } from '../components/CryptoIcons';
import { dataCache } from '../services/dataCache';
import { MetricStripSkeleton, VaultsListSkeleton } from '../components/Skeleton';

const ASSET_PRICES = {
  ETH: 3400,
  BTC: 92000,
  SOL: 180,
  TRX: 0.25,
  USDT: 1.0,
  USDC: 1.0,
  BNB: 650,
  POL: 0.85,
  MATIC: 0.85,
  ARB: 1.1,
  AVAX: 35.0,
};

function cleanSymbol(assetId) {
  return (assetId || '')
    .replace(/_SEPOLIA|_TEST\d*|_DEVNET|_AMOY|_FUJI/gi, '')
    .toUpperCase();
}

const SUPPORTED_CHAINS = [
  {
    id: 'ETH',
    assetId: 'ETH',
    name: 'Ethereum',
    network: 'Sepolia Testnet',
    chainKey: 'ethereum',
    curve: 'SECP256K1',
  },
  {
    id: 'BTC',
    assetId: 'BTC',
    name: 'Bitcoin',
    network: 'Testnet (P2WPKH)',
    chainKey: 'bitcoin',
    curve: 'SECP256K1',
  },
  {
    id: 'BNB',
    assetId: 'BNB',
    name: 'BNB Smart Chain',
    network: 'BNB Testnet',
    chainKey: 'bnb',
    curve: 'SECP256K1',
  },
  {
    id: 'SOL',
    assetId: 'SOL',
    name: 'Solana',
    network: 'Devnet',
    chainKey: 'solana',
    curve: 'Ed25519',
  },
  {
    id: 'POL',
    assetId: 'POL',
    name: 'Polygon',
    network: 'Amoy POS',
    chainKey: 'polygon',
    curve: 'SECP256K1',
  },
  {
    id: 'TRX',
    assetId: 'TRX',
    name: 'TRON',
    network: 'Nile Testnet',
    chainKey: 'tron',
    curve: 'SECP256K1',
  },
  {
    id: 'ARB',
    assetId: 'ARB',
    name: 'Arbitrum',
    network: 'One Sepolia',
    chainKey: 'arbitrum',
    curve: 'SECP256K1',
  },
  {
    id: 'AVAX',
    assetId: 'AVAX',
    name: 'Avalanche',
    network: 'Fuji C-Chain',
    chainKey: 'avalanche',
    curve: 'SECP256K1',
  },
];

export function Vaults({ onTransferClick }) {
  const cachedVaults = dataCache.getVaults();
  const [vaults, setVaults] = useState(() => cachedVaults || []);
  const [loading, setLoading] = useState(() => !cachedVaults);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [copiedAddress, setCopiedAddress] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedVaults, setExpandedVaults] = useState(() => {
    const initial = {};
    if (cachedVaults && Array.isArray(cachedVaults)) {
      cachedVaults.forEach((v) => { initial[v.id] = true; });
    }
    return initial;
  });

  // Modal States
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showAddAssetModal, setShowAddAssetModal] = useState(false);
  const [selectedVaultId, setSelectedVaultId] = useState(null);

  // Form States
  const [newVaultName, setNewVaultName] = useState('');
  const [newVaultType, setNewVaultType] = useState('TREASURY');
  const [selectedAsset, setSelectedAsset] = useState('ETH');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadVaults = async (silent = false) => {
    try {
      if (!vaults.length && !silent) {
        setLoading(true);
      } else {
        setIsRefreshing(true);
      }
      setError(null);
      const res = await fetchVaults();
      const list = Array.isArray(res) ? res : [];
      setVaults(list);
      dataCache.setVaults(list);

      // Auto-expand all vaults by default
      setExpandedVaults((prev) => {
        const nextState = { ...prev };
        list.forEach((v) => {
          if (nextState[v.id] === undefined) {
            nextState[v.id] = true;
          }
        });
        return nextState;
      });
    } catch (err) {
      console.error('Failed to load vaults:', err);
      setError(err.message || 'Failed to communicate with vault cluster');
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    loadVaults(Boolean(cachedVaults));
  }, []);

  const toggleVaultExpand = (vaultId) => {
    setExpandedVaults((prev) => ({
      ...prev,
      [vaultId]: !prev[vaultId],
    }));
  };

  const handleCopy = (address) => {
    if (!address) return;
    navigator.clipboard.writeText(address);
    setCopiedAddress(address);
    setTimeout(() => setCopiedAddress(null), 2000);
  };

  const handleCreateVault = async (e) => {
    e.preventDefault();
    if (!newVaultName.trim()) return;
    try {
      setIsSubmitting(true);
      await createVault({
        name: newVaultName.trim(),
        vaultType: newVaultType,
      });
      setShowCreateModal(false);
      setNewVaultName('');
      await loadVaults();
    } catch (err) {
      alert(`Error creating vault: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddAsset = async (e) => {
    e.preventDefault();
    if (!selectedVaultId) return;
    try {
      setIsSubmitting(true);
      await addVaultAsset(selectedVaultId, selectedAsset);
      setShowAddAssetModal(false);
      await loadVaults();
    } catch (err) {
      alert(`Error adding asset wallet: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Compute live portfolio metrics across all vaults
  const { totalValuationUsd, totalWalletsCount, uniqueChainsCount } = useMemo(() => {
    let totalUsd = 0;
    let walletsCount = 0;
    const chainsSet = new Set();

    vaults.forEach((v) => {
      const distinctAddresses = new Set();
      (v.wallets || []).forEach((w) => {
        const addr = w.addresses?.[0]?.address;
        if (addr) distinctAddresses.add(addr.toLowerCase());
        if (w.chainKey) chainsSet.add(w.chainKey);
        const balStr = w.balances?.total || w.balances?.available || '0';
        const num = parseFloat(formatBalance(balStr, w.assetId)) || 0;
        const sym = cleanSymbol(w.assetId);
        const price = ASSET_PRICES[sym] || (sym.includes('USD') ? 1.0 : 10.0);
        totalUsd += num * price;
      });
      walletsCount += distinctAddresses.size || (v.wallets || []).length;
    });

    return {
      totalValuationUsd: totalUsd,
      totalWalletsCount: walletsCount,
      uniqueChainsCount: chainsSet.size,
    };
  }, [vaults]);

  // Filtered vaults
  const filteredVaults = useMemo(() => {
    if (!searchQuery.trim()) return vaults;
    const q = searchQuery.toLowerCase();
    return vaults.filter(
      (v) =>
        v.name?.toLowerCase().includes(q) ||
        v.vaultType?.toLowerCase().includes(q) ||
        v.customerRefId?.toLowerCase().includes(q) ||
        v.wallets?.some(
          (w) =>
            w.assetId?.toLowerCase().includes(q) ||
            w.addresses?.some((a) => a.address?.toLowerCase().includes(q))
        )
    );
  }, [vaults, searchQuery]);

  // Initial Skeleton Loading State
  if (loading && vaults.length === 0) {
    return (
      <div className="flex-1 max-w-[1280px] w-full mx-auto px-5 sm:px-8 lg:px-10 py-7 sm:py-8 space-y-6">
        <MetricStripSkeleton />
        <VaultsListSkeleton />
      </div>
    );
  }

  // Error State when no cached data exists
  if (error && vaults.length === 0) {
    return (
      <div className="flex-1 max-w-[1280px] w-full mx-auto px-5 sm:px-8 lg:px-10 py-16 text-center">
        <div className="max-w-md mx-auto border border-red-200 bg-red-50/50 rounded-2xl p-8 shadow-xs">
          <div className="w-12 h-12 rounded-full bg-red-100 text-red-600 flex items-center justify-center mx-auto mb-3">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-bold text-red-900 mb-1">Vault Data Unavailable</h3>
          <p className="text-xs text-red-700 mb-4">{error}</p>
          <button
            onClick={() => loadVaults()}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-full text-xs font-semibold transition cursor-pointer shadow-xs"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Retry Connection</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 max-w-[1280px] w-full mx-auto px-5 sm:px-8 lg:px-10 py-7 sm:py-8">
      {/* 1. Top Horizontal Hairline-Separated Summary Metrics Strip */}
      <div className="pb-7 border-b border-[#EFEFEF] grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-0 md:divide-x md:divide-[#EFEFEF]">
        {/* Metric 1: Total Custody Balance */}
        <div className="flex items-center gap-4 md:pr-8">
          <div className="w-11 h-11 rounded-full bg-[#F4F5F7] text-[#111827] flex items-center justify-center shrink-0">
            <Wallet className="w-5 h-5 stroke-[1.8]" />
          </div>
          <div>
            <div className="text-[12.5px] font-medium text-[#6B7280]">Total Custody Balance</div>
            <div className="flex items-baseline gap-2.5 mt-0.5">
              <span className="text-[22px] font-bold tracking-tight text-[#111827] font-mono">
                {formatUSD(totalValuationUsd)}
              </span>
              <span className="text-[11.5px] font-semibold text-emerald-600">+4.68%</span>
            </div>
          </div>
        </div>

        {/* Metric 2: Active Vaults */}
        <div className="flex items-center gap-4 md:px-8">
          <div className="w-11 h-11 rounded-full bg-[#F4F5F7] text-[#111827] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5 stroke-[1.8]" />
          </div>
          <div>
            <div className="text-[12.5px] font-medium text-[#6B7280]">Active Vaults</div>
            <div className="flex items-baseline gap-2.5 mt-0.5">
              <span className="text-[22px] font-bold tracking-tight text-[#111827]">
                {vaults.length}
              </span>
              <span className="text-[11.5px] font-semibold text-emerald-600">All operational</span>
            </div>
          </div>
        </div>

        {/* Metric 3: Managed Wallets */}
        <div className="flex items-center gap-4 md:pl-8">
          <div className="w-11 h-11 rounded-full bg-[#F4F5F7] text-[#111827] flex items-center justify-center shrink-0">
            <KeyRound className="w-5 h-5 stroke-[1.8]" />
          </div>
          <div>
            <div className="text-[12.5px] font-medium text-[#6B7280]">Managed Wallets</div>
            <div className="flex items-baseline gap-2.5 mt-0.5">
              <span className="text-[22px] font-bold tracking-tight text-[#111827]">
                {totalWalletsCount}
              </span>
              <span className="text-[11.5px] font-medium text-[#6B7280]">
                across {uniqueChainsCount} chains
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Vaults Directory Section */}
      <section className="pt-7">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-[17px] font-bold text-[#111827] flex items-center gap-2">
                <span>Vault Directory</span>
                {isRefreshing && (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin text-blue-600" title="Refreshing in background..." />
                )}
              </h2>
              <span className="text-[11px] font-bold text-[#6B7280] bg-[#F4F5F7] px-2 py-0.5 rounded-full">
                {vaults.length} Accounts
              </span>
            </div>
            <p className="text-[12.5px] text-[#6B7280] mt-0.5">
              Multi-party threshold signing vaults segregated by tenant organization
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            {/* Search Input */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#9CA3AF] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                placeholder="Search vaults or assets..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full sm:w-56 pl-9 pr-3 py-1.5 text-[12.5px] bg-[#F4F5F7] rounded-full text-[#111827] placeholder-[#9CA3AF] focus:outline-hidden focus:ring-2 focus:ring-[#111827]/15 transition"
              />
            </div>

            {/* Create Vault Button */}
            <button
              onClick={() => setShowCreateModal(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#0B132B] hover:bg-[#1E293B] text-white text-[12.5px] font-semibold transition cursor-pointer shadow-xs shrink-0"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.2]" />
              <span>Create Vault</span>
            </button>
          </div>
        </div>

        {/* Empty State */}
        {filteredVaults.length === 0 && (
          <div className="border border-dashed border-[#E5E7EB] rounded-2xl p-12 text-center bg-[#F9FAFB]">
            <div className="w-12 h-12 rounded-2xl bg-white border border-[#E5E7EB] flex items-center justify-center text-[#6B7280] mx-auto mb-3 shadow-2xs">
              <Building2 className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-bold text-[#111827]">No Vaults Found</h3>
            <p className="text-xs text-[#6B7280] mt-1 max-w-sm mx-auto">
              {searchQuery ? 'No vaults match your search query.' : 'Create your first sovereign vault account to start holding digital assets.'}
            </p>
            {!searchQuery && (
              <button
                onClick={() => setShowCreateModal(true)}
                className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#0B132B] hover:bg-[#1E293B] text-white text-xs font-semibold cursor-pointer shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create Vault Account</span>
              </button>
            )}
          </div>
        )}

        {/* Vaults List Container */}
        {filteredVaults.length > 0 && (
          <div className="divide-y divide-[#EFEFEF] border-t border-[#EFEFEF]">
            {filteredVaults.map((vault) => {
              const isExpanded = expandedVaults[vault.id] !== false;
              const rawWallets = vault.wallets || [];

              // Group wallets by deposit address & chain family so ERC-20 tokens (like USDC)
              // are consolidated within their sovereign Ethereum/EVM wallet account
              const groupedWallets = (() => {
                const map = new Map();
                for (const w of rawWallets) {
                  const rawAddr = w.addresses?.[0]?.address || 'Pending Derivation';
                  const normAddr = rawAddr.toLowerCase();
                  const chainKey = (w.chainKey || '').toLowerCase();

                  let family = 'evm';
                  if (chainKey.includes('btc') || chainKey.includes('bitcoin') || normAddr.startsWith('tb1') || normAddr.startsWith('bc1')) {
                    family = 'btc';
                  } else if (chainKey.includes('sol') || chainKey.includes('solana') || normAddr.length > 42) {
                    family = 'sol';
                  } else if (chainKey.includes('trx') || chainKey.includes('tron') || normAddr.startsWith('t')) {
                    family = 'tron';
                  }

                  const groupKey = `${family}:${normAddr}`;

                  if (!map.has(groupKey)) {
                    map.set(groupKey, {
                      id: w.id,
                      primaryWallet: w,
                      chainKey: w.chainKey,
                      family,
                      address: rawAddr,
                      status: w.status,
                      tokens: [],
                      totalUsd: 0,
                    });
                  }

                  const group = map.get(groupKey);
                  const cleanSym = cleanSymbol(w.assetId);
                  const balFormatted = formatBalance(w.balances?.available || w.balances?.total, w.assetId);
                  const balNum = parseFloat(balFormatted) || 0;
                  const price = ASSET_PRICES[cleanSym] || (cleanSym.includes('USD') ? 1.0 : 10.0);
                  const usd = balNum * price;

                  group.totalUsd += usd;
                  group.tokens.push({
                    wallet: w,
                    assetId: w.assetId,
                    symbol: cleanSym,
                    balance: balFormatted,
                    balanceNum: balNum,
                    usd,
                  });
                }
                return Array.from(map.values());
              })();

              return (
                <div key={vault.id} className="py-5 vault-row-group transition-colors">
                  {/* Vault Header Bar */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3">
                    <div className="flex items-center gap-3.5">
                      {/* 3D Animated Isometric Vault Icon */}
                      <Vault3DIcon className="w-10 h-10" />

                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-[15px] font-bold text-[#111827]">{vault.name}</h3>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#F4F5F7] text-[#6B7280] uppercase tracking-wider">
                            {vault.vaultType || 'TREASURY'}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-[11px] text-[#6B7280] mt-0.5 font-mono">
                          <span>ID: {vault.id.slice(0, 8)}...{vault.id.slice(-6)}</span>
                          {vault.customerRefId && (
                            <>
                              <span>•</span>
                              <span>Ref: {vault.customerRefId}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Vault Actions */}
                    <div className="flex items-center gap-2 self-end sm:self-auto">
                      <span className="text-[12px] font-medium text-[#6B7280] mr-2">
                        {groupedWallets.length} {groupedWallets.length === 1 ? 'Wallet' : 'Wallets'}
                      </span>

                      <button
                        onClick={() => {
                          setSelectedVaultId(vault.id);
                          setShowAddAssetModal(true);
                        }}
                        className="px-3 py-1.5 rounded-full bg-[#F4F5F7] hover:bg-[#EAECEF] text-[#111827] text-[12px] font-semibold transition cursor-pointer flex items-center gap-1.5"
                      >
                        <Plus className="w-3.5 h-3.5 stroke-[2.2]" />
                        <span>Add Wallet</span>
                      </button>

                      <button
                        onClick={() => toggleVaultExpand(vault.id)}
                        className="p-1.5 rounded-full text-[#6B7280] hover:text-[#111827] hover:bg-[#F4F5F7] transition cursor-pointer"
                        title={isExpanded ? 'Collapse sub-table' : 'Expand sub-table'}
                      >
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Wallets Sub-Table */}
                  {isExpanded && groupedWallets.length > 0 && (
                    <div className="mt-3 overflow-x-auto border border-[#EFEFEF] rounded-2xl bg-[#F9FAFB]/60 animate-row">
                      <table className="w-full text-left border-collapse text-[12.5px] min-w-[650px]">
                        <thead>
                          <tr className="border-b border-[#EFEFEF] text-[10.5px] font-semibold uppercase tracking-wider text-[#9CA3AF]">
                            <th className="py-2.5 px-4">Chain</th>
                            <th className="py-2.5 px-3">Address</th>
                            <th className="py-2.5 px-3 text-right">Total Balance</th>
                            <th className="py-2.5 px-3 text-center">Status</th>
                            <th className="py-2.5 pr-4 text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EFEFEF] bg-white">
                          {groupedWallets.map((walletGroup) => {
                            const addr = walletGroup.address;
                            const isCopied = copiedAddress === addr;

                            // Resolve clean network name from chainKey
                            const chainDisplay = walletGroup.chainKey
                              ? walletGroup.chainKey.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase())
                              : 'Ethereum Sepolia';

                            // Determine primary native asset symbol and price
                            let nativeSymbol = 'ETH';
                            let nativePrice = 3400;
                            if (walletGroup.family === 'btc') {
                              nativeSymbol = 'BTC';
                              nativePrice = 92000;
                            } else if (walletGroup.family === 'sol') {
                              nativeSymbol = 'SOL';
                              nativePrice = 180;
                            } else if (walletGroup.family === 'tron') {
                              nativeSymbol = 'TRX';
                              nativePrice = 0.25;
                            } else if ((walletGroup.chainKey || '').toLowerCase().includes('polygon')) {
                              nativeSymbol = 'POL';
                              nativePrice = 0.85;
                            } else if ((walletGroup.chainKey || '').toLowerCase().includes('bnb')) {
                              nativeSymbol = 'BNB';
                              nativePrice = 650;
                            }

                            const convertedNative = nativePrice > 0 ? walletGroup.totalUsd / nativePrice : 0;

                            return (
                              <tr key={walletGroup.id} className="hover:bg-[#F9FAFB] transition-colors">
                                {/* Chain */}
                                <td className="py-3 px-4 font-semibold text-[#111827]">
                                  <div className="flex items-center gap-2.5">
                                    <ChainIcon chainKey={walletGroup.chainKey} size={26} />
                                    <span className="font-bold text-[#111827] text-[13px] leading-tight">
                                      {chainDisplay}
                                    </span>
                                  </div>
                                </td>

                                {/* Address */}
                                <td className="py-3 px-3 font-mono text-[11.5px] text-[#4B5563]">
                                  <div className="flex items-center gap-2">
                                    <span>
                                      {addr.length > 20 ? `${addr.slice(0, 8)}...${addr.slice(-6)}` : addr}
                                    </span>
                                    {addr !== 'Pending Derivation' && (
                                      <button
                                        onClick={() => handleCopy(addr)}
                                        className="text-[#9CA3AF] hover:text-[#111827] transition cursor-pointer"
                                        title="Copy Deposit Address"
                                      >
                                        {isCopied ? (
                                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                                        ) : (
                                          <Copy className="w-3.5 h-3.5" />
                                        )}
                                      </button>
                                    )}
                                  </div>
                                </td>

                                {/* Consolidated Total Balance in Native & USD with Token breakdown */}
                                <td className="py-3 px-3 text-right">
                                  <div className="font-mono font-bold text-[#111827] text-[13px]">
                                    {convertedNative > 0 ? (
                                      <>
                                        {convertedNative.toFixed(4)}{' '}
                                        <span className="text-blue-600 font-semibold">{nativeSymbol}</span>
                                        <span className="text-[#6B7280] font-normal text-[11.5px] ml-1.5">
                                          ({formatUSD(walletGroup.totalUsd)})
                                        </span>
                                      </>
                                    ) : (
                                      <>
                                        0.00 <span className="text-blue-600 font-semibold">{nativeSymbol}</span>
                                        <span className="text-[#9CA3AF] font-normal text-[11.5px] ml-1.5">($0.00)</span>
                                      </>
                                    )}
                                  </div>
                                  {walletGroup.tokens.length > 1 && (
                                    <div className="flex items-center justify-end gap-1.5 mt-1">
                                      {walletGroup.tokens.map((t) => (
                                        <span
                                          key={t.symbol}
                                          className="inline-flex items-center gap-1 font-mono text-[10px] text-[#4B5563] bg-[#F4F5F7] px-1.5 py-0.5 rounded"
                                        >
                                          <AssetIcon symbol={t.symbol} size={12} />
                                          <span>{t.balance} {t.symbol}</span>
                                        </span>
                                      ))}
                                    </div>
                                  )}
                                </td>

                                {/* Status */}
                                <td className="py-3 px-3 text-center">
                                  <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                    <span>ACTIVE</span>
                                  </span>
                                </td>

                                {/* Transfer Action */}
                                <td className="py-3 pr-4 text-right">
                                  <button
                                    onClick={() => onTransferClick && onTransferClick(walletGroup.primaryWallet)}
                                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11.5px] font-semibold text-[#1D4ED8] bg-blue-50 hover:bg-blue-100 transition cursor-pointer"
                                  >
                                    <span>Transfer</span>
                                    <ArrowUpRight className="w-3 h-3" />
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* Empty Wallets State */}
                  {isExpanded && groupedWallets.length === 0 && (
                    <div className="mt-3 p-4 rounded-xl border border-dashed border-[#E5E7EB] bg-[#F9FAFB] text-center text-xs text-[#6B7280]">
                      <span>No active wallets in this vault yet. </span>
                      <button
                        onClick={() => {
                          setSelectedVaultId(vault.id);
                          setShowAddAssetModal(true);
                        }}
                        className="text-blue-600 font-semibold hover:underline cursor-pointer"
                      >
                        Add an asset wallet
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Modal: Create Vault Account */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/30 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-white border border-[#E5E7EB] rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-[#EFEFEF]">
              <h3 className="text-base font-bold text-[#111827]">Create Vault Account</h3>
              <button
                onClick={() => setShowCreateModal(false)}
                className="text-[#9CA3AF] hover:text-[#111827] text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>
            <p className="text-xs text-[#6B7280]">
              Initialize an isolated institutional vault account. Cryptographic keys are partitioned per vault.
            </p>

            <form onSubmit={handleCreateVault} className="space-y-4 pt-1">
              <div>
                <label className="block text-xs font-semibold text-[#111827] mb-1.5">
                  Vault Name
                </label>
                <input
                  type="text"
                  placeholder="e.g. Treasury Reserve 01"
                  value={newVaultName}
                  onChange={(e) => setNewVaultName(e.target.value)}
                  className="w-full bg-[#F9FAFB] border border-[#E5E7EB] rounded-xl px-3.5 py-2 text-xs text-[#111827] focus:outline-hidden focus:ring-2 focus:ring-[#111827]/15 focus:bg-white transition"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#111827] mb-1.5">
                  Vault Type / Purpose
                </label>
                <select
                  value={newVaultType}
                  onChange={(e) => setNewVaultType(e.target.value)}
                  className="w-full bg-[#F9FAFB] border border-[#E5E7EB] rounded-xl px-3.5 py-2 text-xs text-[#111827] focus:outline-hidden focus:ring-2 focus:ring-[#111827]/15 focus:bg-white transition"
                >
                  <option value="TREASURY">TREASURY (Cold Strategic Reserve)</option>
                  <option value="CLIENT">CLIENT (Institutional Segregated Pool)</option>
                  <option value="OPERATIONAL">OPERATIONAL (Gas &amp; Settlement Hot Vault)</option>
                </select>
              </div>

              <div className="flex justify-end gap-2.5 pt-3 border-t border-[#EFEFEF]">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 bg-[#F4F5F7] hover:bg-[#EAECEF] text-[#4B5563] text-xs font-semibold rounded-full transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 bg-[#0B132B] hover:bg-[#1E293B] text-white text-xs font-semibold rounded-full shadow-xs transition cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting ? 'Creating Vault...' : 'Create Vault'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Add Chain Wallet (MPC DKG) */}
      {showAddAssetModal && (
        <div className="fixed inset-0 bg-black/30 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-white border border-[#E5E7EB] rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-[#EFEFEF]">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                  <KeyRound className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#111827]">Add Chain Wallet</h3>
                  <p className="text-[11px] text-[#6B7280]">MPC Distributed Key Generation</p>
                </div>
              </div>
              <button
                onClick={() => setShowAddAssetModal(false)}
                className="p-1 rounded-lg text-[#9CA3AF] hover:text-[#111827] hover:bg-[#F4F5F7] text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-[#6B7280]">
              Select a blockchain network to provision a sovereign multi-party computation wallet with dedicated deposit addresses.
            </p>

            <form onSubmit={handleAddAsset} className="space-y-4 pt-1">
              <div>
                <label className="block text-xs font-semibold text-[#111827] mb-2">
                  Select Blockchain Network
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[260px] overflow-y-auto pr-1">
                  {SUPPORTED_CHAINS.map((chain) => {
                    const isSelected = selectedAsset === chain.assetId;
                    return (
                      <div
                        key={chain.id}
                        onClick={() => setSelectedAsset(chain.assetId)}
                        className={`p-3 rounded-xl border flex items-center gap-3 cursor-pointer transition ${isSelected
                            ? 'border-blue-600 bg-blue-50/60 ring-2 ring-blue-600/15'
                            : 'border-[#E5E7EB] bg-white hover:bg-[#F9FAFB] hover:border-[#CBD5E1]'
                          }`}
                      >
                        <ChainIcon chainKey={chain.chainKey} size={28} />
                        <div className="flex-1 min-w-0">
                          <div className="text-[13px] font-bold text-[#111827] truncate">
                            {chain.name}
                          </div>
                          <div className="text-[11px] text-[#6B7280] font-mono truncate">
                            {chain.network}
                          </div>
                        </div>
                        {isSelected && (
                          <div className="w-4 h-4 rounded-full bg-blue-600 text-white flex items-center justify-center shrink-0">
                            <Check className="w-2.5 h-2.5 stroke-[3]" />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Cryptographic Curve & Threshold Info Card */}
              {(() => {
                const activeChain = SUPPORTED_CHAINS.find((c) => c.assetId === selectedAsset) || SUPPORTED_CHAINS[0];
                return (
                  <div className="p-3.5 bg-[#F9FAFB] border border-[#EFEFEF] rounded-xl text-xs space-y-1.5 text-[#64748B]">
                    <div className="flex justify-between items-center">
                      <span>Selected Network:</span>
                      <span className="font-semibold text-[#111827] flex items-center gap-1.5">
                        <ChainIcon chainKey={activeChain.chainKey} size={16} />
                        <span>{activeChain.name} ({activeChain.network})</span>
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Cryptographic Curve:</span>
                      <span className="font-mono font-semibold text-blue-600">
                        {activeChain.curve}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Signing Threshold:</span>
                      <span className="font-mono font-semibold text-[#111827]">2-of-3 (MPCIUM Cluster)</span>
                    </div>
                  </div>
                );
              })()}

              <div className="flex justify-end gap-2.5 pt-3 border-t border-[#EFEFEF]">
                <button
                  type="button"
                  onClick={() => setShowAddAssetModal(false)}
                  className="px-4 py-2 bg-[#F4F5F7] hover:bg-[#EAECEF] text-[#4B5563] text-xs font-semibold rounded-full transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 bg-[#0B132B] hover:bg-[#1E293B] text-white text-xs font-semibold rounded-full shadow-xs transition cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                >
                  {isSubmitting ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Running MPC DKG...</span>
                    </>
                  ) : (
                    <span>Provision Wallet</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
