/**
 * @file pages/NftsView.jsx
 * @description Institutional Custody NFTs Portfolio screen.
 * Matches institutional_custody_nfts_portfolio.html with 3-column metric strip,
 * Gallery & List view toggles, slide-over detail drawer with traits grid,
 * and MPC threshold transfer modal with internal vault vs. external whitelist routing.
 */

import React, { useState, useEffect, useMemo } from 'react';
import {
  Hexagon,
  Search,
  LayoutGrid,
  List,
  ChevronDown,
  Copy,
  Check,
  RefreshCw,
  Building2,
  ExternalLink,
  ShieldCheck,
  Layers,
  ArrowUpRight,
  X,
  Sparkles,
  Info,
  Clock,
  ArrowRight,
} from 'lucide-react';
import { fetchNfts, transferNft, fetchVaults, fetchWhitelistedWallets } from '../services/api';
import { ChainIcon } from '../components/CryptoIcons';
import { formatUSD } from '../utils/formatters';
import { dataCache } from '../services/dataCache';
import { NftsGridSkeleton } from '../components/Skeleton';

export function NftsView({ onNavigateToVaults }) {
  const cached = dataCache.getNfts();
  const [data, setData] = useState(() => cached || { nfts: [], metrics: {} });
  const [loading, setLoading] = useState(() => !cached);
  const [error, setError] = useState(null);
  const [viewMode, setViewMode] = useState('GALLERY'); // 'GALLERY' or 'LIST'
  const [search, setSearch] = useState('');
  const [selectedChainFilter, setSelectedChainFilter] = useState('ALL');
  const [selectedVaultFilter, setSelectedVaultFilter] = useState('ALL');
  const [copiedContract, setCopiedContract] = useState(null);

  // Slide-over Detail Drawer
  const [selectedNft, setSelectedNft] = useState(null);

  // Transfer Modal
  const [transferModalNft, setTransferModalNft] = useState(null);
  const [vaults, setVaults] = useState([]);
  const [whitelisted, setWhitelisted] = useState([]);
  const [transferMode, setTransferMode] = useState('INTERNAL'); // 'INTERNAL' or 'EXTERNAL'
  const [targetVaultId, setTargetVaultId] = useState('');
  const [targetWhitelistedAddress, setTargetWhitelistedAddress] = useState('');
  const [targetCustomAddress, setTargetCustomAddress] = useState('');
  const [transferSubmitting, setTransferSubmitting] = useState(false);
  const [transferError, setTransferError] = useState(null);
  const [transferSuccess, setTransferSuccess] = useState(false);

  const loadData = async (silent = false) => {
    try {
      if (!data.nfts.length && !silent) setLoading(true);
      setError(null);
      const res = await fetchNfts();
      setData(res);
      dataCache.setNfts(res);
    } catch (err) {
      console.error('Failed to load NFTs:', err);
      setError(err.message || 'Failed to query custody NFT portfolio');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData(Boolean(cached));
    // Fetch auxiliary routing options for transfer modal
    fetchVaults().then((v) => setVaults(v || [])).catch(() => {});
    fetchWhitelistedWallets().then((w) => setWhitelisted(w || [])).catch(() => {});
  }, []);

  const handleCopy = (text, e) => {
    if (e) e.stopPropagation();
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedContract(text);
    setTimeout(() => setCopiedContract(null), 2000);
  };

  const nfts = data.nfts || [];
  const metrics = data.metrics || {
    totalNfts: nfts.length,
    collectionsCount: 0,
    totalFloorUsd: 0,
    vaultsCount: 0,
    chainsCount: 0,
  };

  // Derive unique chains and vaults for toolbar
  const { uniqueChains, uniqueVaults } = useMemo(() => {
    const cSet = new Set();
    const vSet = new Set();
    nfts.forEach((item) => {
      if (item.chain) cSet.add(item.chain);
      if (item.vaultName) vSet.add(item.vaultName);
    });
    return {
      uniqueChains: Array.from(cSet),
      uniqueVaults: Array.from(vSet),
    };
  }, [nfts]);

  // Chain filter tabs
  const chainTabs = [
    { id: 'ALL', label: 'All Chains', count: nfts.length },
    {
      id: 'ethereum',
      label: 'Ethereum',
      chainKey: 'ethereum',
      count: nfts.filter((n) => (n.chain || '').toLowerCase().includes('eth')).length,
    },
    {
      id: 'polygon',
      label: 'Polygon',
      chainKey: 'polygon',
      count: nfts.filter((n) => (n.chain || '').toLowerCase().includes('polygon')).length,
    },
    {
      id: 'solana',
      label: 'Solana',
      chainKey: 'solana',
      count: nfts.filter((n) => (n.chain || '').toLowerCase().includes('solana')).length,
    },
    {
      id: 'base',
      label: 'Base',
      chainKey: 'base',
      count: nfts.filter((n) => (n.chain || '').toLowerCase().includes('base')).length,
    },
  ];

  // Filtered NFTs
  const filteredNfts = useMemo(() => {
    return nfts.filter((item) => {
      if (selectedChainFilter !== 'ALL') {
        const chainStr = (item.chain || '').toLowerCase();
        if (!chainStr.includes(selectedChainFilter.toLowerCase())) return false;
      }

      if (selectedVaultFilter !== 'ALL' && item.vaultName !== selectedVaultFilter) {
        return false;
      }

      if (search.trim()) {
        const q = search.toLowerCase();
        const match =
          item.name?.toLowerCase().includes(q) ||
          item.collectionName?.toLowerCase().includes(q) ||
          item.tokenId?.toLowerCase().includes(q) ||
          item.contractAddress?.toLowerCase().includes(q) ||
          item.vaultName?.toLowerCase().includes(q);
        if (!match) return false;
      }

      return true;
    });
  }, [nfts, selectedChainFilter, selectedVaultFilter, search]);

  // Open Transfer Modal
  const handleOpenTransfer = (nft, e) => {
    if (e) e.stopPropagation();
    setTransferModalNft(nft);
    setTransferMode('INTERNAL');
    // Default to first target vault that is not current
    const availableTargets = vaults.filter((v) => v.id !== nft.vaultAccountId);
    setTargetVaultId(availableTargets[0]?.id || '');
    // Default whitelisted address
    const firstAddr = whitelisted[0]?.assets?.[0]?.address || '';
    setTargetWhitelistedAddress(firstAddr);
    setTargetCustomAddress('');
    setTransferError(null);
    setTransferSuccess(false);
  };

  const handleExecuteTransfer = async (e) => {
    e.preventDefault();
    if (!transferModalNft) return;

    let destination = '';
    if (transferMode === 'INTERNAL') {
      const targetVault = vaults.find((v) => v.id === targetVaultId);
      if (!targetVault) {
        setTransferError('Please select a target institutional vault');
        return;
      }
      destination = targetVault.id;
    } else {
      destination = targetWhitelistedAddress || targetCustomAddress.trim();
      if (!destination) {
        setTransferError('Please select or specify a destination address');
        return;
      }
    }

    try {
      setTransferSubmitting(true);
      setTransferError(null);
      await transferNft({
        nftId: transferModalNft.id,
        transferType: transferMode,
        destination,
      });

      setTransferSuccess(true);
      setTimeout(() => {
        setTransferModalNft(null);
        setTransferSuccess(false);
        loadData(true);
      }, 1500);
    } catch (err) {
      setTransferError(err.message || 'Failed to dispatch MPC transfer approval');
    } finally {
      setTransferSubmitting(false);
    }
  };

  return (
    <div className="flex-1 max-w-[1280px] w-full mx-auto px-5 sm:px-8 lg:px-10 py-7 sm:py-8 space-y-6">
      {/* 1. Three-Column Metric Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 py-4 border-b border-[#EFEFEF]">
        {/* Metric 1: Total NFTs Held */}
        <div className="flex items-center gap-4">
          <div className="w-11 h-11 rounded-full bg-[#F4F5F7] text-[#111827] flex items-center justify-center shrink-0">
            <Hexagon className="w-5 h-5 stroke-[1.8]" />
          </div>
          <div>
            <div className="text-[12px] font-medium text-[#6B7280]">Total NFTs Held</div>
            <div className="flex items-baseline gap-2.5 mt-0.5">
              <span className="text-[22px] font-bold tracking-tight text-[#111827]">
                {metrics.totalNfts} {metrics.totalNfts === 1 ? 'Asset' : 'Assets'}
              </span>
              <span className="text-[11.5px] font-medium text-[#6B7280]">
                across {metrics.collectionsCount} collections
              </span>
            </div>
          </div>
        </div>

        {/* Metric 2: Estimated Floor Value */}
        <div className="flex items-center gap-4 md:border-l md:border-[#EFEFEF] md:pl-8">
          <div className="w-11 h-11 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5 stroke-[1.8]" />
          </div>
          <div>
            <div className="text-[12px] font-medium text-[#6B7280]">Estimated Floor Valuation</div>
            <div className="flex items-baseline gap-2.5 mt-0.5">
              <span className="text-[22px] font-bold tracking-tight text-[#111827]">
                {formatUSD(metrics.totalFloorUsd || 0)}
              </span>
              <span className="text-[11px] font-semibold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">
                Real-Time Floor
              </span>
            </div>
          </div>
        </div>

        {/* Metric 3: Custody Vaults & Chains */}
        <div className="flex items-center gap-4 md:border-l md:border-[#EFEFEF] md:pl-8">
          <div className="w-11 h-11 rounded-full bg-[#F4F5F7] text-[#111827] flex items-center justify-center shrink-0">
            <Building2 className="w-5 h-5 stroke-[1.8]" />
          </div>
          <div>
            <div className="text-[12px] font-medium text-[#6B7280]">Custody Vaults & Chains</div>
            <div className="flex items-baseline gap-2.5 mt-0.5">
              <span className="text-[22px] font-bold tracking-tight text-[#111827]">
                {metrics.vaultsCount} Vaults
              </span>
              <span className="text-[11.5px] font-medium text-[#6B7280]">
                on {metrics.chainsCount} networks
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Toolbar: Chain Filter Pills, Vault Dropdown, Search & View Toggle */}
      <div className="pt-2 pb-2 flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
        {/* Chain Filter Pills */}
        <div className="flex flex-wrap items-center gap-2">
          {chainTabs.map((tab) => {
            const isActive = selectedChainFilter === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setSelectedChainFilter(tab.id)}
                className={`flex items-center gap-2 px-3.5 py-1.5 rounded-full text-[12px] transition cursor-pointer ${
                  isActive
                    ? 'font-bold bg-[#111827] text-white shadow-2xs'
                    : 'font-medium bg-[#F4F5F7] text-[#6B7280] hover:text-[#111827] hover:bg-[#EAECEF]'
                }`}
              >
                {tab.chainKey && <ChainIcon chainKey={tab.chainKey} size={15} />}
                <span>{tab.label}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                    isActive ? 'bg-white/20 text-white' : 'bg-black/5 text-[#4B5563]'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Right: Vault Selector, Search, Gallery/List Toggle */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Vault Selector */}
          <div className="relative">
            <select
              value={selectedVaultFilter}
              onChange={(e) => setSelectedVaultFilter(e.target.value)}
              className="appearance-none bg-[#F4F5F7] hover:bg-[#EAECEF] text-[#111827] text-[12px] font-medium pl-3 pr-7 py-1.5 rounded-full cursor-pointer focus:outline-hidden transition"
            >
              <option value="ALL">All Vaults</option>
              {uniqueVaults.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-[#6B7280] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {/* Search Input */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search collection, token..."
              className="pl-8.5 pr-3 py-1.5 text-[12px] bg-[#F4F5F7] rounded-full text-[#111827] placeholder-[#9CA3AF] focus:outline-hidden focus:ring-2 focus:ring-[#111827]/15 transition w-44 sm:w-56"
            />
          </div>

          {/* View Toggle: Gallery vs List */}
          <div className="flex items-center bg-[#F4F5F7] p-1 rounded-full border border-[#E5E7EB]">
            <button
              onClick={() => setViewMode('GALLERY')}
              className={`p-1.5 rounded-full transition cursor-pointer ${
                viewMode === 'GALLERY' ? 'bg-white text-[#111827] shadow-xs' : 'text-[#9CA3AF]'
              }`}
              title="Gallery Grid View"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setViewMode('LIST')}
              className={`p-1.5 rounded-full transition cursor-pointer ${
                viewMode === 'LIST' ? 'bg-white text-[#111827] shadow-xs' : 'text-[#9CA3AF]'
              }`}
              title="Table List View"
            >
              <List className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* 4. Skeleton Loading */}
      {loading && nfts.length === 0 && <NftsGridSkeleton />}

      {/* 5. Empty State */}
      {!loading && filteredNfts.length === 0 && (
        <div className="border border-dashed border-[#E5E7EB] rounded-2xl p-14 text-center bg-[#F9FAFB] my-6">
          <div className="w-12 h-12 rounded-2xl bg-white border border-[#E5E7EB] flex items-center justify-center text-[#6B7280] mx-auto mb-3 shadow-2xs">
            <Hexagon className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-bold text-[#111827]">No NFTs Found</h3>
          <p className="text-xs text-[#6B7280] mt-1 max-w-sm mx-auto">
            {search
              ? 'No collectibles match your search filter criteria.'
              : 'Transfer or deposit an ERC-721/1155 asset to any of your segregated custody vaults.'}
          </p>
        </div>
      )}

      {/* 6. Gallery Grid View */}
      {viewMode === 'GALLERY' && filteredNfts.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {filteredNfts.map((item) => (
            <div
              key={item.id}
              onClick={() => setSelectedNft(item)}
              className="group border border-[#EFEFEF] rounded-2xl bg-white shadow-2xs overflow-hidden hover:shadow-md hover:border-[#CBD5E1] transition-all duration-200 cursor-pointer flex flex-col justify-between"
            >
              {/* Artwork Media Header */}
              <div className="relative aspect-square bg-[#F4F5F7] overflow-hidden">
                <img
                  src={item.imageUrl}
                  alt={item.name}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  onError={(e) => {
                    e.target.src =
                      'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=600&q=80';
                  }}
                />
                {/* Chain Badge Top-Right */}
                <div className="absolute top-3 right-3 p-1.5 rounded-full bg-white/90 backdrop-blur-xs shadow-xs border border-white/50">
                  <ChainIcon chainKey={item.chain} size={16} />
                </div>
                {/* Collection Tag Bottom-Left */}
                <div className="absolute bottom-3 left-3 px-2 py-0.5 rounded-md bg-black/75 backdrop-blur-xs text-white text-[10px] font-semibold">
                  {item.collectionName}
                </div>
              </div>

              {/* Card Body */}
              <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-bold text-[14.5px] text-[#111827] group-hover:text-blue-600 transition-colors truncate">
                      {item.name}
                    </h3>
                    <span className="font-mono text-[11px] font-semibold text-[#6B7280] bg-[#F4F5F7] px-1.5 py-0.5 rounded">
                      #{item.tokenId}
                    </span>
                  </div>

                  {/* Custody Vault Pill */}
                  <div className="flex items-center gap-1.5 text-[11px] text-[#6B7280] mt-1.5 truncate">
                    <Building2 className="w-3.5 h-3.5 text-[#9CA3AF] shrink-0" />
                    <span className="truncate">{item.vaultName}</span>
                  </div>
                </div>

                {/* Floor Price & Action Button */}
                <div className="pt-3 border-t border-[#EFEFEF] flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-medium text-[#9CA3AF] uppercase">Floor Value</div>
                    <div className="font-mono font-bold text-[13px] text-[#111827]">
                      {item.floorPriceEth > 0 ? `${item.floorPriceEth} ETH` : 'N/A'}{' '}
                      <span className="text-[11px] font-normal text-[#6B7280]">
                        ({formatUSD(item.floorPriceUsd || 0)})
                      </span>
                    </div>
                  </div>

                  <button
                    onClick={(e) => handleOpenTransfer(item, e)}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11.5px] font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 transition cursor-pointer"
                  >
                    <span>Transfer</span>
                    <ArrowUpRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 7. Table List View */}
      {viewMode === 'LIST' && filteredNfts.length > 0 && (
        <div className="border border-[#EFEFEF] rounded-2xl bg-white shadow-2xs overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px] min-w-[750px]">
            <thead>
              <tr className="text-[10.5px] font-bold uppercase tracking-wider text-[#9CA3AF] border-b border-[#EFEFEF] bg-[#FAFBFD]">
                <th className="py-3 px-4">Artwork & Asset</th>
                <th className="py-3 px-3">Custody Vault</th>
                <th className="py-3 px-3">Network / Standard</th>
                <th className="py-3 px-3">Contract Address</th>
                <th className="py-3 px-3 text-right">Floor Value</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFEFEF]">
              {filteredNfts.map((item) => {
                const isCopied = copiedContract === item.contractAddress;
                return (
                  <tr
                    key={item.id}
                    onClick={() => setSelectedNft(item)}
                    className="hover:bg-[#F9FAFB] transition-colors cursor-pointer group"
                  >
                    {/* Artwork & Asset */}
                    <td className="py-3 px-4 font-semibold text-[#111827]">
                      <div className="flex items-center gap-3">
                        <img
                          src={item.imageUrl}
                          alt={item.name}
                          className="w-10 h-10 rounded-xl object-cover border border-[#E5E7EB] shrink-0"
                          onError={(e) => {
                            e.target.src =
                              'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=600&q=80';
                          }}
                        />
                        <div>
                          <div className="font-bold text-[#111827] group-hover:text-blue-600 transition-colors">
                            {item.name}
                          </div>
                          <div className="text-[11px] text-[#6B7280] font-normal">
                            {item.collectionName} • #{item.tokenId}
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Vault Account */}
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-1.5 font-medium text-[#111827]">
                        <Building2 className="w-3.5 h-3.5 text-[#9CA3AF] shrink-0" />
                        <span>{item.vaultName}</span>
                      </div>
                      <span className="text-[10px] text-[#9CA3AF] uppercase tracking-wider">
                        TREASURY VAULT
                      </span>
                    </td>

                    {/* Network / Standard */}
                    <td className="py-3 px-3">
                      <div className="inline-flex items-center gap-1.5 font-medium text-[11.5px] text-[#374151] bg-[#F4F5F7] px-2.5 py-1 rounded-md">
                        <ChainIcon chainKey={item.chain} size={15} />
                        <span>{item.chain?.replace(/_/g, ' ')}</span>
                      </div>
                      <div className="text-[10px] text-[#9CA3AF] mt-0.5 font-mono">{item.standard}</div>
                    </td>

                    {/* Contract Address */}
                    <td className="py-3 px-3 font-mono text-[11.5px] text-[#6B7280]">
                      <div className="flex items-center gap-1.5">
                        <span>
                          {item.contractAddress.length > 18
                            ? `${item.contractAddress.slice(0, 8)}...${item.contractAddress.slice(-6)}`
                            : item.contractAddress}
                        </span>
                        <button
                          onClick={(e) => handleCopy(item.contractAddress, e)}
                          className="text-[#9CA3AF] hover:text-[#111827] transition cursor-pointer p-0.5"
                          title="Copy Contract Address"
                        >
                          {isCopied ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </td>

                    {/* Floor Value */}
                    <td className="py-3 px-3 text-right font-mono font-bold text-[#111827]">
                      {item.floorPriceEth > 0 ? `${item.floorPriceEth} ETH` : 'N/A'}
                      <div className="text-[11px] font-normal text-[#6B7280]">
                        {formatUSD(item.floorPriceUsd || 0)}
                      </div>
                    </td>

                    {/* Action */}
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={(e) => handleOpenTransfer(item, e)}
                        className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11.5px] font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 transition cursor-pointer"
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

      {/* 8. Slide-Over Detail Drawer */}
      {selectedNft && (
        <div className="fixed inset-0 z-50 overflow-hidden animate-in fade-in duration-200">
          <div
            onClick={() => setSelectedNft(null)}
            className="absolute inset-0 bg-black/40 backdrop-blur-xs transition-opacity"
          />

          <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
            <aside className="w-screen max-w-md bg-white border-l border-[#E5E7EB] shadow-2xl flex flex-col justify-between animate-in slide-in-from-right duration-200">
              {/* Drawer Header */}
              <div className="p-5 border-b border-[#EFEFEF] flex items-center justify-between bg-white">
                <div>
                  <h3 className="font-bold text-[16px] text-[#111827]">{selectedNft.name}</h3>
                  <p className="text-[11.5px] text-[#6B7280]">
                    {selectedNft.collectionName} • #{selectedNft.tokenId}
                  </p>
                </div>
                <button
                  onClick={() => setSelectedNft(null)}
                  className="p-1.5 rounded-lg text-[#9CA3AF] hover:text-[#111827] hover:bg-[#F4F5F7] transition cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Drawer Scrollable Content */}
              <div className="flex-1 overflow-y-auto p-5 space-y-5">
                {/* Full Artwork Image */}
                <div className="aspect-square rounded-2xl overflow-hidden bg-[#F4F5F7] border border-[#E5E7EB]">
                  <img
                    src={selectedNft.imageUrl}
                    alt={selectedNft.name}
                    className="w-full h-full object-cover"
                  />
                </div>

                {/* Key Custody Details Grid */}
                <div className="p-4 rounded-xl bg-[#F9FAFB] border border-[#EFEFEF] space-y-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[#6B7280]">Custody Vault</span>
                    <span className="font-bold text-[#111827]">{selectedNft.vaultName}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#6B7280]">Network / Standard</span>
                    <span className="font-semibold text-[#111827]">
                      {selectedNft.chain} ({selectedNft.standard})
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#6B7280]">Contract</span>
                    <span className="font-mono text-[11px] text-[#111827]">
                      {selectedNft.contractAddress?.slice(0, 8)}...{selectedNft.contractAddress?.slice(-6)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#6B7280]">Token ID</span>
                    <span className="font-mono text-[#111827]">#{selectedNft.tokenId}</span>
                  </div>
                  <div className="flex items-center justify-between pt-1 border-t border-[#E5E7EB]">
                    <span className="text-[#6B7280]">Estimated Floor</span>
                    <span className="font-mono font-bold text-sm text-[#111827]">
                      {formatUSD(selectedNft.floorPriceUsd || 0)}
                    </span>
                  </div>
                </div>

                {/* On-Chain Metadata Traits Grid */}
                {selectedNft.traits && Array.isArray(selectedNft.traits) && selectedNft.traits.length > 0 && (
                  <div>
                    <h4 className="text-[12px] font-bold text-[#111827] uppercase tracking-wider mb-2.5">
                      On-Chain Metadata Traits
                    </h4>
                    <div className="grid grid-cols-2 gap-2.5">
                      {selectedNft.traits.map((t, idx) => (
                        <div
                          key={idx}
                          className="p-2.5 rounded-xl bg-[#F4F5F7] border border-[#E5E7EB] text-center"
                        >
                          <div className="text-[10px] font-semibold text-[#9CA3AF] uppercase tracking-wider">
                            {t.trait_type}
                          </div>
                          <div className="text-[12px] font-bold text-[#111827] mt-0.5 truncate">
                            {t.value}
                          </div>
                          {t.rarity && (
                            <div className="text-[10px] text-blue-600 font-semibold mt-0.5">
                              {t.rarity}% have this
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Provenance History Timeline */}
                <div>
                  <h4 className="text-[12px] font-bold text-[#111827] uppercase tracking-wider mb-2.5">
                    Custody Provenance
                  </h4>
                  <div className="space-y-3">
                    <div className="flex items-start gap-3 text-xs">
                      <div className="w-2 h-2 rounded-full bg-emerald-500 mt-1.5 shrink-0" />
                      <div>
                        <div className="font-semibold text-[#111827]">Secured in Vault Account</div>
                        <div className="text-[11px] text-[#6B7280]">
                          DKG key partition generated with MPC threshold quorum.
                        </div>
                      </div>
                    </div>
                    <div className="flex items-start gap-3 text-xs">
                      <div className="w-2 h-2 rounded-full bg-blue-500 mt-1.5 shrink-0" />
                      <div>
                        <div className="font-semibold text-[#111827]">Whitelisted Contract Authorization</div>
                        <div className="text-[11px] text-[#6B7280]">
                          Verified on-chain ERC-721 contract verification indexer.
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Drawer Footer Action */}
              <div className="p-4 border-t border-[#EFEFEF] bg-white">
                <button
                  onClick={() => {
                    const nftToTransfer = selectedNft;
                    setSelectedNft(null);
                    handleOpenTransfer(nftToTransfer);
                  }}
                  className="w-full py-2.5 rounded-xl bg-[#111827] hover:bg-black text-white text-xs font-bold transition cursor-pointer flex items-center justify-center gap-2 shadow-xs"
                >
                  <ArrowUpRight className="w-4 h-4" />
                  <span>Transfer NFT Out of Vault</span>
                </button>
              </div>
            </aside>
          </div>
        </div>
      )}

      {/* 9. Transfer NFT Modal */}
      {transferModalNft && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-white border border-[#E5E7EB] rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-[#EFEFEF]">
              <div className="flex items-center gap-2">
                <Hexagon className="w-4 h-4 text-blue-600" />
                <h3 className="text-base font-bold text-[#111827]">Transfer Custody NFT</h3>
              </div>
              <button
                onClick={() => setTransferModalNft(null)}
                className="text-[#9CA3AF] hover:text-[#111827] text-sm cursor-pointer p-1"
              >
                ✕
              </button>
            </div>

            {/* NFT Snapshot Banner */}
            <div className="flex items-center gap-3 p-3 rounded-xl bg-[#F9FAFB] border border-[#EFEFEF]">
              <img
                src={transferModalNft.imageUrl}
                alt={transferModalNft.name}
                className="w-12 h-12 rounded-lg object-cover border border-[#E5E7EB] shrink-0"
              />
              <div className="min-w-0 flex-1">
                <div className="font-bold text-xs text-[#111827] truncate">{transferModalNft.name}</div>
                <div className="text-[11px] text-[#6B7280]">
                  From: <strong>{transferModalNft.vaultName}</strong> • #{transferModalNft.tokenId}
                </div>
              </div>
              <div className="text-right">
                <div className="text-[10px] text-[#9CA3AF] uppercase">Floor</div>
                <div className="text-xs font-bold font-mono text-[#111827]">
                  {formatUSD(transferModalNft.floorPriceUsd || 0)}
                </div>
              </div>
            </div>

            {/* Transfer Mode Toggle */}
            <div className="flex rounded-xl bg-[#F4F5F7] p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setTransferMode('INTERNAL')}
                className={`flex-1 py-1.5 rounded-lg transition cursor-pointer ${
                  transferMode === 'INTERNAL' ? 'bg-white text-[#111827] shadow-xs' : 'text-[#6B7280]'
                }`}
              >
                Internal Vault Rebalance
              </button>
              <button
                type="button"
                onClick={() => setTransferMode('EXTERNAL')}
                className={`flex-1 py-1.5 rounded-lg transition cursor-pointer ${
                  transferMode === 'EXTERNAL' ? 'bg-white text-[#111827] shadow-xs' : 'text-[#6B7280]'
                }`}
              >
                External Whitelist Destination
              </button>
            </div>

            {transferError && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                {transferError}
              </div>
            )}

            {transferSuccess && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-700 flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-600" />
                <span>MPC signature quorum dispatched. Transfer approved!</span>
              </div>
            )}

            <form onSubmit={handleExecuteTransfer} className="space-y-4 pt-1">
              {transferMode === 'INTERNAL' ? (
                <div>
                  <label className="block text-xs font-semibold text-[#111827] mb-1">
                    Select Target Institutional Vault *
                  </label>
                  <select
                    value={targetVaultId}
                    onChange={(e) => setTargetVaultId(e.target.value)}
                    className="w-full bg-[#F9FAFB] border border-[#E5E7EB] rounded-xl px-3.5 py-2 text-xs text-[#111827] focus:outline-hidden focus:ring-2 focus:ring-[#111827]/15 focus:bg-white transition cursor-pointer"
                    required
                  >
                    {vaults
                      .filter((v) => v.id !== transferModalNft.vaultAccountId)
                      .map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.name} ({v.vaultType || 'TREASURY'})
                        </option>
                      ))}
                  </select>
                  <p className="text-[11px] text-[#6B7280] mt-1">
                    Rebalances the collectible between internal sovereign vaults with zero external gas slippage.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#111827] mb-1">
                      Select Whitelisted Counterparty Destination
                    </label>
                    <select
                      value={targetWhitelistedAddress}
                      onChange={(e) => setTargetWhitelistedAddress(e.target.value)}
                      className="w-full bg-[#F9FAFB] border border-[#E5E7EB] rounded-xl px-3.5 py-2 text-xs text-[#111827] focus:outline-hidden focus:ring-2 focus:ring-[#111827]/15 focus:bg-white transition cursor-pointer"
                    >
                      <option value="">-- Choose from authorized whitelist --</option>
                      {whitelisted.flatMap((w) =>
                        (w.assets || []).map((a) => (
                          <option key={`${w.id}-${a.address}`} value={a.address}>
                            {w.name} ({a.chain}) - {a.address.slice(0, 10)}...{a.address.slice(-6)}
                          </option>
                        ))
                      )}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#111827] mb-1">
                      Or Custom External Address
                    </label>
                    <input
                      type="text"
                      placeholder="0x... or base58 address"
                      value={targetCustomAddress}
                      onChange={(e) => {
                        setTargetCustomAddress(e.target.value);
                        if (e.target.value) setTargetWhitelistedAddress('');
                      }}
                      className="w-full bg-[#F9FAFB] border border-[#E5E7EB] rounded-xl px-3.5 py-2 font-mono text-xs text-[#111827] focus:outline-hidden focus:ring-2 focus:ring-[#111827]/15 focus:bg-white transition"
                    />
                  </div>
                </div>
              )}

              {/* MPC Quorum Badge */}
              <div className="p-3 rounded-xl bg-blue-50/70 border border-blue-100 flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-blue-600" />
                  <span className="font-medium text-blue-900">Security Threshold</span>
                </div>
                <span className="font-bold text-blue-700 font-mono text-[11px]">
                  2-of-3 MPC Quorum Required
                </span>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#EFEFEF]">
                <button
                  type="button"
                  onClick={() => setTransferModalNft(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-[#6B7280] hover:bg-[#F4F5F7] transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={transferSubmitting || transferSuccess}
                  className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-[#111827] hover:bg-black transition cursor-pointer shadow-xs disabled:opacity-50"
                >
                  {transferSubmitting ? 'Signing Quorum...' : 'Authorize MPC Transfer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
export default NftsView;

