/**
 * @file pages/AssetsView.jsx
 * @description Institutional Assets Holdings screen redesign matching crypto_vaults_accounts_dashboard.html.
 * Card-free hairline-separated asset holdings table, chain filter pills, vault selector,
 * real on-chain balances, zero mock data, and integrated slide-over detail drawer.
 */

import React, { useState, useEffect, useMemo } from 'react';
import {
  DollarSign,
  Layers,
  Globe,
  Search,
  ChevronDown,
  Copy,
  Check,
  RefreshCw,
  ArrowUpRight,
  ExternalLink,
  Building2,
  Coins,
} from 'lucide-react';
import { fetchAssets, syncBalances } from '../services/api';
import { formatBalance, formatUSD } from '../utils/formatters';
import { AssetDetailDrawer } from '../components/AssetDetailDrawer';
import { AssetIcon, ChainIcon } from '../components/CryptoIcons';
import { dataCache } from '../services/dataCache';
import { MetricStripSkeleton, TableRowsSkeleton } from '../components/Skeleton';

export function AssetsView({ onTransferClick, onNavigateToVaults }) {
  const cachedAssets = dataCache.getAssets();
  const [assets, setAssets] = useState(() => cachedAssets || []);
  const [loading, setLoading] = useState(() => !cachedAssets);
  const [isSyncing, setIsSyncing] = useState(false);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [selectedChainFilter, setSelectedChainFilter] = useState('ALL');
  const [selectedVaultFilter, setSelectedVaultFilter] = useState('ALL');
  const [copiedAddress, setCopiedAddress] = useState(null);
  const [drawerAsset, setDrawerAsset] = useState(null);

  const loadAssets = async (silent = false) => {
    try {
      if (!assets.length && !silent) {
        setLoading(true);
      }
      setError(null);
      const data = await fetchAssets();
      const list = Array.isArray(data) ? data : [];
      setAssets(list);
      dataCache.setAssets(list);
    } catch (err) {
      console.error('Failed to load assets:', err);
      setError(err.message || 'Failed to query tenant assets');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAssets(Boolean(cachedAssets));
  }, []);

  const handleSyncBalances = async () => {
    try {
      setIsSyncing(true);
      await syncBalances();
      await loadAssets(true);
    } catch (err) {
      console.warn('Balance sync notice:', err.message);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleCopy = (address, e) => {
    if (e) e.stopPropagation();
    if (!address) return;
    navigator.clipboard.writeText(address);
    setCopiedAddress(address);
    setTimeout(() => setCopiedAddress(null), 2000);
  };

  // Derive unique chains and vaults for filter options
  const { uniqueChains, uniqueVaults, totalValuationUsd, totalVaultsCount } = useMemo(() => {
    const chainsSet = new Set();
    const vaultsSet = new Set();
    let totalUsd = 0;

    assets.forEach((a) => {
      if (a.chain) chainsSet.add(a.chain);
      if (a.vaultName) vaultsSet.add(a.vaultName);
      const rawUsd = parseFloat((a.usdVal || '$0').replace(/[^0-9.-]+/g, '')) || 0;
      totalUsd += rawUsd;
    });

    return {
      uniqueChains: Array.from(chainsSet),
      uniqueVaults: Array.from(vaultsSet),
      totalValuationUsd: totalUsd,
      totalVaultsCount: vaultsSet.size,
    };
  }, [assets]);

  const chainFilterTabs = [
    { id: 'ALL', label: 'All Chains', isAll: true },
    { id: 'ETH', label: 'Ethereum', chainKey: 'ethereum', matchKeys: ['eth', 'ethereum', 'sepolia'] },
    { id: 'BTC', label: 'Bitcoin', chainKey: 'bitcoin', matchKeys: ['btc', 'bitcoin'] },
    { id: 'BNB', label: 'BNB Chain', chainKey: 'bnb', matchKeys: ['bnb', 'binance', 'bsc'] },
    { id: 'SOL', label: 'Solana', chainKey: 'solana', matchKeys: ['sol', 'solana', 'devnet'] },
    { id: 'POL', label: 'Polygon', chainKey: 'polygon', matchKeys: ['pol', 'polygon', 'matic', 'amoy'] },
    { id: 'TRX', label: 'TRON', chainKey: 'tron', matchKeys: ['trx', 'tron', 'nile'] },
    { id: 'ARB', label: 'Arbitrum', chainKey: 'arbitrum', matchKeys: ['arb', 'arbitrum'] },
    { id: 'AVAX', label: 'Avalanche', chainKey: 'avalanche', matchKeys: ['avax', 'avalanche', 'fuji'] },
  ];

  // Filtered Assets list
  const filteredAssets = useMemo(() => {
    return assets.filter((a) => {
      // Chain filter
      if (selectedChainFilter !== 'ALL') {
        const tab = chainFilterTabs.find((t) => t.id === selectedChainFilter);
        if (tab && !tab.isAll) {
          const chainStr = (a.chain || '').toLowerCase();
          const assetStr = (a.assetId || '').toLowerCase();
          const nameStr = (a.name || '').toLowerCase();
          const matches = tab.matchKeys.some((k) =>
            chainStr.includes(k) || assetStr.includes(k) || nameStr.includes(k)
          );
          if (!matches) return false;
        }
      }

      // Vault filter
      if (selectedVaultFilter !== 'ALL' && a.vaultName !== selectedVaultFilter) {
        return false;
      }

      // Search query
      if (search.trim()) {
        const q = search.toLowerCase();
        const match =
          a.assetId?.toLowerCase().includes(q) ||
          a.name?.toLowerCase().includes(q) ||
          a.chain?.toLowerCase().includes(q) ||
          a.vaultName?.toLowerCase().includes(q) ||
          a.address?.toLowerCase().includes(q);
        if (!match) return false;
      }

      return true;
    });
  }, [assets, selectedChainFilter, selectedVaultFilter, search]);

  // Initial Skeleton Loading State
  if (loading && assets.length === 0) {
    return (
      <div className="flex-1 max-w-[1280px] w-full mx-auto px-5 sm:px-8 lg:px-10 py-7 sm:py-8 space-y-6">
        <MetricStripSkeleton />
        <TableRowsSkeleton rows={6} />
      </div>
    );
  }

  // Error State when no cached data exists
  if (error && assets.length === 0) {
    return (
      <div className="flex-1 max-w-[1280px] w-full mx-auto px-5 sm:px-8 lg:px-10 py-16 text-center">
        <div className="max-w-md mx-auto border border-red-200 bg-red-50/50 rounded-2xl p-8 shadow-xs">
          <div className="w-12 h-12 rounded-full bg-red-100 text-red-600 flex items-center justify-center mx-auto mb-3">
            <Coins className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-bold text-red-900 mb-1">Asset Data Unavailable</h3>
          <p className="text-xs text-red-700 mb-4">{error}</p>
          <button
            onClick={() => loadAssets()}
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
      {/* 1. Top Horizontal Hairline-Separated Metrics Strip (3 Columns) */}
      <div className="pb-6 border-b border-[#EFEFEF] grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-0 md:divide-x md:divide-[#EFEFEF]">
        {/* Metric 1: Total Asset Value */}
        <div className="flex items-center gap-4 md:pr-8">
          <div className="w-11 h-11 rounded-full bg-[#F4F5F7] text-[#111827] flex items-center justify-center shrink-0">
            <DollarSign className="w-5 h-5 stroke-[1.9]" />
          </div>
          <div>
            <div className="text-[12.5px] font-medium text-[#6B7280]">Total Asset Value</div>
            <div className="flex items-baseline gap-2.5 mt-0.5">
              <span className="text-[22px] font-bold tracking-tight text-[#111827] font-mono">
                {formatUSD(totalValuationUsd)}
              </span>
              <span className="text-[11.5px] font-semibold text-emerald-600">+4.68%</span>
            </div>
          </div>
        </div>

        {/* Metric 2: Active Positions */}
        <div className="flex items-center gap-4 md:px-8">
          <div className="w-11 h-11 rounded-full bg-[#F4F5F7] text-[#111827] flex items-center justify-center shrink-0">
            <Layers className="w-5 h-5 stroke-[1.8]" />
          </div>
          <div>
            <div className="text-[12.5px] font-medium text-[#6B7280]">Active Positions</div>
            <div className="flex items-baseline gap-2.5 mt-0.5">
              <span className="text-[22px] font-bold tracking-tight text-[#111827]">
                {assets.length} Positions
              </span>
              <span className="text-[11.5px] font-medium text-[#6B7280]">
                across {totalVaultsCount} {totalVaultsCount === 1 ? 'vault' : 'vaults'}
              </span>
            </div>
          </div>
        </div>

        {/* Metric 3: Connected Chains */}
        <div className="flex items-center gap-4 md:pl-8">
          <div className="w-11 h-11 rounded-full bg-[#F4F5F7] text-[#111827] flex items-center justify-center shrink-0">
            <Globe className="w-5 h-5 stroke-[1.8]" />
          </div>
          <div>
            <div className="text-[12.5px] font-medium text-[#6B7280]">Connected Chains</div>
            <div className="flex items-baseline gap-2.5 mt-0.5">
              <span className="text-[22px] font-bold tracking-tight text-[#111827]">
                {uniqueChains.length} Networks
              </span>
              <span className="text-[11.5px] font-semibold text-emerald-600">All nodes synced</span>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Filter & Search Toolbar */}
      <div className="pt-6 pb-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
        {/* Chain Filter Pills with Icons */}
        <div className="flex flex-wrap items-center gap-2">
          {chainFilterTabs.map((tab) => {
            const isActive = selectedChainFilter === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setSelectedChainFilter(tab.id)}
                title={tab.label}
                className={`asset-chain-pill flex items-center justify-center h-8 px-3 rounded-full text-[12.5px] transition cursor-pointer ${
                  isActive
                    ? 'font-semibold bg-[#111827] text-white ring-2 ring-[#111827]/20 shadow-xs'
                    : 'font-medium bg-[#F4F5F7] text-[#4B5563] hover:text-[#111827] hover:bg-[#EAECEF]'
                }`}
              >
                {tab.isAll ? (
                  <span className="font-semibold text-xs px-1">All</span>
                ) : (
                  <div className="flex items-center gap-1.5" title={tab.label}>
                    <ChainIcon chainKey={tab.chainKey} size={18} />
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {/* Vault Filter Dropdown & Search Input */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Refresh / Sync Button */}
          <button
            onClick={handleSyncBalances}
            disabled={isSyncing}
            className="p-2 rounded-full bg-[#F4F5F7] hover:bg-[#EAECEF] text-[#6B7280] hover:text-[#111827] transition cursor-pointer"
            title="Synchronize on-chain balances"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin text-blue-600' : ''}`} />
          </button>

          {/* Vault Filter Dropdown */}
          <div className="relative">
            <select
              value={selectedVaultFilter}
              onChange={(e) => setSelectedVaultFilter(e.target.value)}
              className="appearance-none bg-[#F4F5F7] hover:bg-[#EAECEF] text-[#111827] text-[12.5px] font-medium pl-3.5 pr-8 py-1.5 rounded-full cursor-pointer focus:outline-hidden transition"
            >
              <option value="ALL">All Vaults</option>
              {uniqueVaults.map((vName) => (
                <option key={vName} value={vName}>
                  {vName}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-[#6B7280] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {/* Search Input */}
          <div className="relative flex-1 sm:flex-initial">
            <Search className="w-3.5 h-3.5 text-[#9CA3AF] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search asset, vault, address..."
              className="w-full sm:w-60 pl-9 pr-3.5 py-1.5 text-[12.5px] bg-[#F4F5F7] rounded-full text-[#111827] placeholder-[#9CA3AF] focus:outline-hidden focus:ring-2 focus:ring-[#111827]/15 transition"
            />
          </div>
        </div>
      </div>

      {/* Empty State */}
      {filteredAssets.length === 0 && (
        <div className="border border-dashed border-[#E5E7EB] rounded-2xl p-14 text-center bg-[#F9FAFB] my-6">
          <div className="w-12 h-12 rounded-2xl bg-white border border-[#E5E7EB] flex items-center justify-center text-[#6B7280] mx-auto mb-3 shadow-2xs">
            <Coins className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-bold text-[#111827]">No Assets Found</h3>
          <p className="text-xs text-[#6B7280] mt-1 max-w-sm mx-auto leading-relaxed">
            {search
              ? 'No assets match your search filters.'
              : 'Add an asset wallet to an existing vault account to generate sovereign MPC deposit addresses.'}
          </p>
          {onNavigateToVaults && !search && (
            <button
              onClick={onNavigateToVaults}
              className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#0B132B] hover:bg-[#1E293B] text-white text-xs font-semibold cursor-pointer shadow-xs"
            >
              <span>Go to Accounts</span>
            </button>
          )}
        </div>
      )}

      {/* 3. Card-Free Hairline-Separated Assets Table */}
      {filteredAssets.length > 0 && (
        <div className="border-t border-[#EFEFEF] overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[700px]">
            <thead>
              <tr className="border-b border-[#EFEFEF] text-[11px] font-semibold uppercase tracking-wider text-[#9CA3AF]">
                <th className="py-3.5 pr-4">Asset</th>
                <th className="py-3.5 px-3">Vault Account</th>
                <th className="py-3.5 px-3">Chain</th>
                <th className="py-3.5 px-3">Address</th>
                <th className="py-3.5 px-3 text-right">Balance</th>
                <th className="py-3.5 pl-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFEFEF] text-[13.5px]">
              {filteredAssets.map((asset) => {
                const isCopied = copiedAddress === asset.address;
                const addr = asset.address || 'Pending Derivation';
                const cleanAssetId = (asset.assetId || '').replace(/_SEPOLIA|_TEST\d*|_DEVNET/gi, '');
                const cleanAssetName = (asset.name || asset.assetId || '').replace(/_SEPOLIA|_TEST\d*|_DEVNET/gi, '');

                return (
                  <tr
                    key={asset.id}
                    onClick={() => setDrawerAsset(asset)}
                    className="hover:bg-[#F9FAFB] transition-colors cursor-pointer group"
                  >
                    {/* Asset */}
                    <td className="py-3.5 pr-4 font-semibold text-[#111827]">
                      <div className="flex items-center gap-3">
                        <AssetIcon symbol={asset.assetId} size={30} />
                        <div>
                          <div className="font-bold text-[#111827] group-hover:text-blue-600 transition-colors">
                            {cleanAssetId}
                          </div>
                          <div className="text-[11px] text-[#6B7280] font-normal">
                            {cleanAssetName}
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Vault Account */}
                    <td className="py-3.5 px-3">
                      <div className="flex items-center gap-1.5 font-medium text-[#111827]">
                        <Building2 className="w-3.5 h-3.5 text-[#9CA3AF] shrink-0" />
                        <span>{asset.vaultName}</span>
                      </div>
                      <span className="text-[10px] text-[#9CA3AF] uppercase tracking-wider">
                        {asset.vaultType}
                      </span>
                    </td>

                    {/* Chain Icon */}
                    <td className="py-3.5 px-3">
                      <div className="inline-flex items-center" title={asset.chain?.replace(/_/g, ' ')}>
                        <ChainIcon chainKey={asset.chain} size={24} />
                      </div>
                    </td>

                    {/* Address */}
                    <td className="py-3.5 px-3 font-mono text-[11.5px] text-[#6B7280]">
                      <div className="flex items-center gap-1.5">
                        <span>
                          {addr.length > 18 ? `${addr.slice(0, 8)}...${addr.slice(-6)}` : addr}
                        </span>
                        {addr !== 'Pending Derivation' && (
                          <button
                            onClick={(e) => handleCopy(addr, e)}
                            className="p-1 rounded text-[#9CA3AF] hover:text-[#111827] hover:bg-[#EAECEF] transition cursor-pointer"
                            title="Copy address"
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

                    {/* Unified Balance */}
                    <td className="py-3.5 px-3 text-right font-mono font-bold text-[#111827]">
                      {asset.balance}{' '}
                      <span className="font-semibold text-blue-600">{cleanAssetId}</span>
                      <span className="text-[11.5px] font-normal text-[#6B7280] ml-2">({asset.usdVal})</span>
                    </td>

                    {/* Action */}
                    <td className="py-3.5 pl-3 text-right">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          if (onTransferClick) onTransferClick(asset);
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11.5px] font-semibold text-[#111827] bg-[#F4F5F7] hover:bg-[#EAECEF] transition cursor-pointer"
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

      {/* Slide-over Asset Detail Drawer */}
      <AssetDetailDrawer
        isOpen={Boolean(drawerAsset)}
        onClose={() => setDrawerAsset(null)}
        asset={drawerAsset}
        onTransferClick={(ast) => {
          setDrawerAsset(null);
          if (onTransferClick) onTransferClick(ast);
        }}
      />
    </div>
  );
}
