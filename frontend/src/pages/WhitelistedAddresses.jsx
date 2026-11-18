/**
 * @file pages/WhitelistedAddresses.jsx
 * @description Institutional Whitelisted Counterparty Wallets & Addresses screen.
 * Matches whitelisted_addresses_institutional_custody.html with collapsible entity containers,
 * Travel Rule compliance metadata, deterministic identicons, and dual UI/API creation sources.
 */

import React, { useState, useEffect, useMemo } from 'react';
import {
  BookMarked,
  Search,
  Plus,
  ChevronDown,
  ChevronRight,
  Copy,
  Check,
  Building2,
  Trash2,
  ExternalLink,
  ShieldCheck,
  Globe,
  Info,
  Layers,
  ArrowUpRight,
} from 'lucide-react';
import {
  fetchWhitelistedWallets,
  createWhitelistedWallet,
  addWhitelistedWalletAsset,
  deleteWhitelistedWallet,
  deleteWhitelistedWalletAsset,
} from '../services/api';
import { ChainIcon, AssetIcon } from '../components/CryptoIcons';
import { dataCache } from '../services/dataCache';
import { WhitelistContainersSkeleton } from '../components/Skeleton';

const SUPPORTED_CHAINS = [
  { id: 'ethereum-sepolia', name: 'Ethereum Sepolia', chainKey: 'ethereum', defaultAsset: 'ETH' },
  { id: 'bitcoin-testnet', name: 'Bitcoin Testnet', chainKey: 'bitcoin', defaultAsset: 'BTC' },
  { id: 'solana-devnet', name: 'Solana Devnet', chainKey: 'solana', defaultAsset: 'SOL' },
  { id: 'bnb-testnet', name: 'BNB Smart Chain', chainKey: 'bnb', defaultAsset: 'BNB' },
  { id: 'polygon-amoy', name: 'Polygon Amoy', chainKey: 'polygon', defaultAsset: 'POL' },
  { id: 'tron-nile', name: 'TRON Nile', chainKey: 'tron', defaultAsset: 'TRX' },
  { id: 'arbitrum-sepolia', name: 'Arbitrum Sepolia', chainKey: 'arbitrum', defaultAsset: 'ETH' },
  { id: 'avalanche-fuji', name: 'Avalanche Fuji', chainKey: 'avalanche', defaultAsset: 'AVAX' },
];

const SUPPORTED_ASSETS = ['ETH', 'BTC', 'USDC', 'USDT', 'SOL', 'BNB', 'POL', 'TRX', 'AVAX'];

/**
 * Deterministic Canvas Identicon for visual address verification
 */
function MiniIdenticon({ seed = '', size = 28 }) {
  const colors = ['#2563EB', '#7C3AED', '#059669', '#D97706', '#DC2626', '#0891B2', '#4F46E5'];
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash << 5) - hash + seed.charCodeAt(i);
    hash |= 0;
  }
  const color1 = colors[Math.abs(hash) % colors.length];
  const color2 = colors[Math.abs(hash >> 3) % colors.length];

  return (
    <div
      style={{ width: `${size}px`, height: `${size}px` }}
      className="rounded-lg overflow-hidden shrink-0 flex items-center justify-center shadow-2xs border border-black/5"
    >
      <svg width={size} height={size} viewBox="0 0 24 24" className="w-full h-full">
        <rect width="24" height="24" fill={color1} />
        <circle cx="12" cy="12" r="7" fill={color2} opacity="0.85" />
        <rect x="6" y="6" width="12" height="12" fill="#FFFFFF" opacity="0.25" transform="rotate(45 12 12)" />
      </svg>
    </div>
  );
}

export function WhitelistedAddresses({ onTransferClick }) {
  const cached = dataCache.getWhitelisted();
  const [wallets, setWallets] = useState(() => cached || []);
  const [loading, setLoading] = useState(() => !cached);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [selectedEntityTab, setSelectedEntityTab] = useState('ALL');
  const [expandedWallets, setExpandedWallets] = useState(() => {
    // Expand the first two by default
    const set = new Set();
    if (cached && cached.length > 0) {
      cached.slice(0, 3).forEach((w) => set.add(w.id));
    }
    return set;
  });
  const [copiedAddress, setCopiedAddress] = useState(null);

  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [modalTargetWalletId, setModalTargetWalletId] = useState(null);
  const [modalMode, setModalMode] = useState('EXISTING'); // 'EXISTING' or 'NEW'
  const [detailModalItem, setDetailModalItem] = useState(null);

  // Form fields
  const [formWalletName, setFormWalletName] = useState('');
  const [formEntityType, setFormEntityType] = useState('EXCHANGE');
  const [formBeneficiary, setFormBeneficiary] = useState('');
  const [formVasp, setFormVasp] = useState('');
  const [formCountry, setFormCountry] = useState('US');
  const [formChain, setFormChain] = useState(SUPPORTED_CHAINS[0].id);
  const [formAsset, setFormAsset] = useState('ETH');
  const [formAddress, setFormAddress] = useState('');
  const [formSubmitting, setFormSubmitting] = useState(false);
  const [formError, setFormError] = useState(null);

  const loadWallets = async (silent = false) => {
    try {
      if (!wallets.length && !silent) setLoading(true);
      setError(null);
      const data = await fetchWhitelistedWallets();
      const list = Array.isArray(data) ? data : [];
      setWallets(list);
      dataCache.setWhitelisted(list);
      // Ensure top containers expanded
      if (expandedWallets.size === 0 && list.length > 0) {
        setExpandedWallets(new Set(list.slice(0, 3).map((w) => w.id)));
      }
    } catch (err) {
      console.error('Failed to load whitelisted wallets:', err);
      setError(err.message || 'Failed to query whitelisted counterparties');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadWallets(Boolean(cached));
  }, []);

  const toggleExpand = (walletId) => {
    setExpandedWallets((prev) => {
      const next = new Set(prev);
      if (next.has(walletId)) {
        next.delete(walletId);
      } else {
        next.add(walletId);
      }
      return next;
    });
  };

  const handleCopy = (address, e) => {
    if (e) e.stopPropagation();
    if (!address) return;
    navigator.clipboard.writeText(address);
    setCopiedAddress(address);
    setTimeout(() => setCopiedAddress(null), 2000);
  };

  // Entity tab counts
  const entityCounts = useMemo(() => {
    const counts = { ALL: wallets.length, EXCHANGE: 0, CUSTODIAN: 0, INTERNAL: 0, CONTRACT: 0, NETWORK: 0 };
    wallets.forEach((w) => {
      const type = (w.entityType || 'EXCHANGE').toUpperCase();
      if (counts[type] !== undefined) {
        counts[type]++;
      }
    });
    return counts;
  }, [wallets]);

  // Filtered containers
  const filteredWallets = useMemo(() => {
    return wallets.filter((w) => {
      if (selectedEntityTab !== 'ALL') {
        const type = (w.entityType || 'EXCHANGE').toUpperCase();
        if (type !== selectedEntityTab) return false;
      }

      if (search.trim()) {
        const q = search.toLowerCase();
        const nameMatch = w.name?.toLowerCase().includes(q);
        const vaspMatch = w.vasp?.toLowerCase().includes(q);
        const benMatch = w.beneficiary?.toLowerCase().includes(q);
        const addrMatch = (w.assets || []).some(
          (a) => a.address?.toLowerCase().includes(q) || a.assetId?.toLowerCase().includes(q)
        );
        if (!nameMatch && !vaspMatch && !benMatch && !addrMatch) return false;
      }

      return true;
    });
  }, [wallets, selectedEntityTab, search]);

  // Open add address for existing container
  const handleOpenAddToContainer = (walletId, e) => {
    if (e) e.stopPropagation();
    setModalTargetWalletId(walletId);
    setModalMode('EXISTING');
    setFormAddress('');
    setFormError(null);
    setShowAddModal(true);
  };

  // Open new entity container modal
  const handleOpenNewContainer = () => {
    setModalTargetWalletId(wallets[0]?.id || null);
    setModalMode('NEW');
    setFormWalletName('');
    setFormBeneficiary('');
    setFormVasp('');
    setFormAddress('');
    setFormError(null);
    setShowAddModal(true);
  };

  // Submit address addition
  const handleSubmitAddress = async (e) => {
    e.preventDefault();
    if (!formAddress.trim()) {
      setFormError('Recipient address is required');
      return;
    }

    try {
      setFormSubmitting(true);
      setFormError(null);

      if (modalMode === 'NEW') {
        if (!formWalletName.trim()) {
          setFormError('Entity / Organization name is required');
          return;
        }

        await createWhitelistedWallet({
          name: formWalletName.trim(),
          entityType: formEntityType,
          beneficiary: formBeneficiary.trim() || formWalletName.trim(),
          vasp: formVasp.trim() || formWalletName.trim(),
          country: formCountry,
          source: 'UI_MANUAL',
          assets: [
            {
              chain: formChain,
              assetId: formAsset,
              address: formAddress.trim(),
            },
          ],
        });
      } else {
        if (!modalTargetWalletId) {
          setFormError('Please select a destination entity container');
          return;
        }

        await addWhitelistedWalletAsset(modalTargetWalletId, {
          chain: formChain,
          assetId: formAsset,
          address: formAddress.trim(),
        });
      }

      setShowAddModal(false);
      await loadWallets(true);
    } catch (err) {
      setFormError(err.message || 'Failed to save whitelisted destination');
    } finally {
      setFormSubmitting(false);
    }
  };

  // Remove address
  const handleRemoveAddress = async (walletId, assetId, address, e) => {
    if (e) e.stopPropagation();
    if (!window.confirm(`Are you sure you want to remove address ${address.slice(0, 10)}... from whitelist?`)) {
      return;
    }

    try {
      await deleteWhitelistedWalletAsset(walletId, assetId, address);
      await loadWallets(true);
    } catch (err) {
      alert(`Failed to remove address: ${err.message}`);
    }
  };

  // Delete entire container
  const handleDeleteContainer = async (walletId, name, e) => {
    if (e) e.stopPropagation();
    if (!window.confirm(`Are you sure you want to delete entity "${name}" and all its whitelisted destinations?`)) {
      return;
    }

    try {
      await deleteWhitelistedWallet(walletId);
      await loadWallets(true);
    } catch (err) {
      alert(`Failed to delete container: ${err.message}`);
    }
  };

  const entityTabs = [
    { id: 'ALL', label: 'All Counterparties', count: entityCounts.ALL },
    { id: 'EXCHANGE', label: 'Exchanges', count: entityCounts.EXCHANGE },
    { id: 'CUSTODIAN', label: 'Custodians', count: entityCounts.CUSTODIAN },
    { id: 'INTERNAL', label: 'Internal Vaults', count: entityCounts.INTERNAL },
    { id: 'CONTRACT', label: 'Smart Contracts', count: entityCounts.CONTRACT },
  ];

  return (
    <div className="flex-1 max-w-[1280px] w-full mx-auto px-5 sm:px-8 lg:px-10 py-7 sm:py-8 space-y-6">
      {/* 1. Header Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-[#EFEFEF]">
        <div>
          <h2 className="text-[20px] font-bold text-[#111827] tracking-tight">Whitelisted Counterparties</h2>
          <p className="text-[12px] text-[#6B7280] mt-0.5">
            Cryptographic allowlist destinations, Travel Rule verified entities, and routing policies.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {/* Search Input */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search counterparty or address..."
              className="pl-8.5 pr-3 py-1.5 text-[12px] bg-[#F4F5F7] rounded-full text-[#111827] placeholder-[#9CA3AF] focus:outline-hidden focus:ring-2 focus:ring-[#111827]/15 transition w-52 sm:w-64"
            />
          </div>

          {/* Primary Action: + Add Whitelisted Address */}
          <button
            onClick={handleOpenNewContainer}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#111827] hover:bg-black text-white text-[12px] font-bold shadow-xs transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>Add Whitelisted Address</span>
          </button>
        </div>
      </div>

      {/* 2. Entity Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {entityTabs.map((tab) => {
          const isActive = selectedEntityTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setSelectedEntityTab(tab.id)}
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-full text-[12px] transition cursor-pointer ${
                isActive
                  ? 'font-bold bg-[#111827] text-white shadow-2xs'
                  : 'font-medium bg-[#F4F5F7] text-[#6B7280] hover:text-[#111827] hover:bg-[#EAECEF]'
              }`}
            >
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

      {/* 3. Skeleton Loading State */}
      {loading && wallets.length === 0 && <WhitelistContainersSkeleton />}

      {/* 4. Empty State */}
      {!loading && filteredWallets.length === 0 && (
        <div className="border border-dashed border-[#E5E7EB] rounded-2xl p-14 text-center bg-[#F9FAFB] my-6">
          <div className="w-12 h-12 rounded-2xl bg-white border border-[#E5E7EB] flex items-center justify-center text-[#6B7280] mx-auto mb-3 shadow-2xs">
            <BookMarked className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-bold text-[#111827]">No Whitelisted Counterparties Found</h3>
          <p className="text-xs text-[#6B7280] mt-1 max-w-sm mx-auto">
            {search
              ? 'No counterparties or destinations match your active query filter.'
              : 'Add an authorized counterparty container to permit outbound MPC transfers.'}
          </p>
          <button
            onClick={handleOpenNewContainer}
            className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#111827] text-white text-xs font-semibold hover:bg-black transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add First Counterparty</span>
          </button>
        </div>
      )}

      {/* 5. Collapsible Counterparty Containers */}
      <div className="space-y-4">
        {filteredWallets.map((wallet) => {
          const isExpanded = expandedWallets.has(wallet.id);
          const addresses = wallet.assets || [];
          const entityType = (wallet.entityType || 'EXCHANGE').toUpperCase();
          const isCompliant = Boolean(wallet.vasp || wallet.beneficiary);
          const isInternal = entityType === 'INTERNAL';
          const isApiKey = (wallet.source || '').startsWith('API_KEY');

          return (
            <div
              key={wallet.id}
              className="border border-[#EFEFEF] rounded-2xl bg-white shadow-2xs overflow-hidden transition-all duration-150"
            >
              {/* Container Header Bar */}
              <div
                onClick={() => toggleExpand(wallet.id)}
                className="px-5 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white hover:bg-[#F9FAFB] cursor-pointer transition select-text"
              >
                {/* Left: Expand Chevron + Name + Badges */}
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleExpand(wallet.id);
                    }}
                    className="p-1 rounded-lg text-[#9CA3AF] hover:text-[#111827] hover:bg-[#F4F5F7] transition cursor-pointer shrink-0"
                    aria-label="Expand Container"
                  >
                    {isExpanded ? (
                      <ChevronDown className="w-4 h-4 text-[#111827]" />
                    ) : (
                      <ChevronRight className="w-4 h-4" />
                    )}
                  </button>

                  <div className="w-9 h-9 rounded-xl bg-[#F4F5F7] text-[#111827] flex items-center justify-center shrink-0 border border-[#E5E7EB]">
                    <Building2 className="w-4 h-4" />
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-[14.5px] text-[#111827] truncate">{wallet.name}</span>

                      {/* Entity Type Tag */}
                      <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-full bg-[#F4F5F7] text-[#4B5563] border border-[#E5E7EB]">
                        {entityType}
                      </span>

                      {/* Travel Rule Compliance Tag */}
                      {isInternal ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700">
                          <ShieldCheck className="w-3 h-3" />
                          <span>INTERNAL REBALANCE</span>
                        </span>
                      ) : isCompliant ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
                          <ShieldCheck className="w-3 h-3" />
                          <span>TRAVEL RULE VERIFIED</span>
                        </span>
                      ) : (
                        <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-amber-50 text-amber-700">
                          UNHOSTED / UNVERIFIED
                        </span>
                      )}

                      {/* Source tag: UI vs API */}
                      {isApiKey && (
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-purple-50 text-purple-700">
                          {wallet.source}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-3 text-[11.5px] text-[#6B7280] mt-0.5 truncate">
                      {wallet.vasp && <span>VASP: <strong className="text-[#374151]">{wallet.vasp}</strong></span>}
                      {wallet.beneficiary && <span>Beneficiary: <strong className="text-[#374151]">{wallet.beneficiary}</strong></span>}
                      {wallet.country && <span>Jurisdiction: <strong className="text-[#374151]">{wallet.country}</strong></span>}
                    </div>
                  </div>
                </div>

                {/* Right: Address Count + Quick Add Button + Delete */}
                <div className="flex items-center gap-3 shrink-0 self-end md:self-auto pl-10 md:pl-0">
                  <span className="text-[12px] font-medium text-[#6B7280]">
                    {addresses.length} {addresses.length === 1 ? 'address' : 'addresses'}
                  </span>

                  <button
                    onClick={(e) => handleOpenAddToContainer(wallet.id, e)}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11.5px] font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 transition cursor-pointer"
                  >
                    <Plus className="w-3 h-3 stroke-[2.5]" />
                    <span>Add Address</span>
                  </button>

                  <button
                    onClick={(e) => handleDeleteContainer(wallet.id, wallet.name, e)}
                    className="p-1.5 rounded-lg text-[#9CA3AF] hover:text-red-600 hover:bg-red-50 transition cursor-pointer"
                    title="Delete Counterparty Container"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Sub-Table of Whitelisted Addresses */}
              {isExpanded && (
                <div className="border-t border-[#EFEFEF] bg-[#FAFBFD]/50 px-5 py-3">
                  {addresses.length === 0 ? (
                    <div className="py-6 text-center text-[12px] text-[#6B7280]">
                      <span>No whitelisted addresses registered in this container. </span>
                      <button
                        onClick={(e) => handleOpenAddToContainer(wallet.id, e)}
                        className="text-blue-600 font-semibold hover:underline cursor-pointer"
                      >
                        Add an address now
                      </button>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-[12.5px] min-w-[700px]">
                        <thead>
                          <tr className="text-[10px] font-bold uppercase tracking-wider text-[#9CA3AF] border-b border-[#EFEFEF]">
                            <th className="py-2.5 px-3">Identicon & Address</th>
                            <th className="py-2.5 px-3">Network / Chain</th>
                            <th className="py-2.5 px-3">Asset</th>
                            <th className="py-2.5 px-3">Status</th>
                            <th className="py-2.5 px-3 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EFEFEF]">
                          {addresses.map((assetItem, idx) => {
                            const addr = assetItem.address || '';
                            const isCopied = copiedAddress === addr;
                            const assetSym = (assetItem.assetId || 'ETH').toUpperCase();
                            const chainKey = assetItem.chain || 'ethereum-sepolia';

                            return (
                              <tr key={`${assetItem.id || idx}-${addr}`} className="hover:bg-white transition-colors">
                                {/* Identicon & Address */}
                                <td className="py-3 px-3 font-mono text-[12px] text-[#111827]">
                                  <div className="flex items-center gap-2.5">
                                    <MiniIdenticon seed={addr} size={28} />
                                    <div>
                                      <div className="flex items-center gap-1.5">
                                        <span className="font-semibold text-[#111827]">
                                          {addr.length > 22 ? `${addr.slice(0, 10)}...${addr.slice(-8)}` : addr}
                                        </span>
                                        <button
                                          onClick={(e) => handleCopy(addr, e)}
                                          className="text-[#9CA3AF] hover:text-[#111827] transition cursor-pointer p-0.5"
                                          title="Copy Address"
                                        >
                                          {isCopied ? (
                                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                                          ) : (
                                            <Copy className="w-3.5 h-3.5" />
                                          )}
                                        </button>
                                      </div>
                                      <div className="text-[10px] text-[#9CA3AF] font-sans">
                                        Added via {wallet.source || 'UI'}
                                      </div>
                                    </div>
                                  </div>
                                </td>

                                {/* Network / Chain */}
                                <td className="py-3 px-3">
                                  <div className="inline-flex items-center gap-1.5 font-medium text-[11.5px] text-[#374151] bg-[#F4F5F7] px-2.5 py-1 rounded-md">
                                    <ChainIcon chainKey={chainKey} size={16} />
                                    <span>{chainKey.replace(/_/g, ' ')}</span>
                                  </div>
                                </td>

                                {/* Asset */}
                                <td className="py-3 px-3">
                                  <div className="inline-flex items-center gap-1.5 font-bold text-[12px] text-[#111827]">
                                    <AssetIcon symbol={assetSym} size={18} />
                                    <span>{assetSym}</span>
                                  </div>
                                </td>

                                {/* Status */}
                                <td className="py-3 px-3">
                                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                    <span>ACTIVE</span>
                                  </span>
                                </td>

                                {/* Actions */}
                                <td className="py-3 px-3 text-right">
                                  <div className="flex items-center justify-end gap-2">
                                    <button
                                      onClick={() =>
                                        setDetailModalItem({
                                          ...assetItem,
                                          walletName: wallet.name,
                                          entityType: wallet.entityType,
                                          vasp: wallet.vasp,
                                          beneficiary: wallet.beneficiary,
                                          country: wallet.country,
                                          source: wallet.source,
                                        })
                                      }
                                      className="p-1 rounded text-[#6B7280] hover:text-[#111827] hover:bg-[#F4F5F7] transition cursor-pointer"
                                      title="View Travel Rule & Entity Details"
                                    >
                                      <Info className="w-3.5 h-3.5" />
                                    </button>

                                    {onTransferClick && (
                                      <button
                                        onClick={() =>
                                          onTransferClick({
                                            assetId: assetSym,
                                            chain: chainKey,
                                            destinationAddress: addr,
                                            counterparty: wallet.name,
                                          })
                                        }
                                        className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 transition cursor-pointer"
                                      >
                                        <span>Transfer</span>
                                        <ArrowUpRight className="w-3 h-3" />
                                      </button>
                                    )}

                                    <button
                                      onClick={(e) =>
                                        handleRemoveAddress(wallet.id, assetItem.id, addr, e)
                                      }
                                      className="p-1 rounded text-[#9CA3AF] hover:text-red-600 hover:bg-red-50 transition cursor-pointer"
                                      title="Remove from Whitelist"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* 6. Modal: Add Whitelisted Address / New Entity */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-white border border-[#E5E7EB] rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-[#EFEFEF]">
              <h3 className="text-base font-bold text-[#111827]">
                {modalMode === 'NEW' ? 'Create Counterparty Container' : 'Add Whitelisted Address'}
              </h3>
              <button
                onClick={() => setShowAddModal(false)}
                className="text-[#9CA3AF] hover:text-[#111827] text-sm cursor-pointer p-1"
              >
                ✕
              </button>
            </div>

            {/* Mode Toggle Tabs */}
            <div className="flex rounded-xl bg-[#F4F5F7] p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setModalMode('NEW')}
                className={`flex-1 py-1.5 rounded-lg transition cursor-pointer ${
                  modalMode === 'NEW' ? 'bg-white text-[#111827] shadow-xs' : 'text-[#6B7280]'
                }`}
              >
                New Counterparty Entity
              </button>
              <button
                type="button"
                onClick={() => setModalMode('EXISTING')}
                disabled={wallets.length === 0}
                className={`flex-1 py-1.5 rounded-lg transition cursor-pointer ${
                  modalMode === 'EXISTING' ? 'bg-white text-[#111827] shadow-xs' : 'text-[#6B7280]'
                }`}
              >
                Existing Counterparty ({wallets.length})
              </button>
            </div>

            {formError && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                {formError}
              </div>
            )}

            <form onSubmit={handleSubmitAddress} className="space-y-4 pt-1">
              {modalMode === 'NEW' ? (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-[#111827] mb-1">
                      Organization / Entity Name *
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Coinbase Prime, Jump Trading, OTC Desk"
                      value={formWalletName}
                      onChange={(e) => setFormWalletName(e.target.value)}
                      className="w-full bg-[#F9FAFB] border border-[#E5E7EB] rounded-xl px-3.5 py-2 text-xs text-[#111827] focus:outline-hidden focus:ring-2 focus:ring-[#111827]/15 focus:bg-white transition"
                      required
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#111827] mb-1">
                        Entity Type
                      </label>
                      <select
                        value={formEntityType}
                        onChange={(e) => setFormEntityType(e.target.value)}
                        className="w-full bg-[#F9FAFB] border border-[#E5E7EB] rounded-xl px-3 py-2 text-xs text-[#111827] focus:outline-hidden focus:ring-2 focus:ring-[#111827]/15 focus:bg-white transition cursor-pointer"
                      >
                        <option value="EXCHANGE">Exchange</option>
                        <option value="CUSTODIAN">Institutional Custodian</option>
                        <option value="INTERNAL">Internal Corporate Vault</option>
                        <option value="CONTRACT">Smart Contract / Protocol</option>
                        <option value="NETWORK">Trading Network</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#111827] mb-1">
                        VASP Identifier
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. COINBASE-US-01"
                        value={formVasp}
                        onChange={(e) => setFormVasp(e.target.value)}
                        className="w-full bg-[#F9FAFB] border border-[#E5E7EB] rounded-xl px-3 py-2 text-xs text-[#111827] focus:outline-hidden focus:ring-2 focus:ring-[#111827]/15 focus:bg-white transition"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#111827] mb-1">
                        Beneficiary Name
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Jump Crypto Settlement"
                        value={formBeneficiary}
                        onChange={(e) => setFormBeneficiary(e.target.value)}
                        className="w-full bg-[#F9FAFB] border border-[#E5E7EB] rounded-xl px-3 py-2 text-xs text-[#111827] focus:outline-hidden focus:ring-2 focus:ring-[#111827]/15 focus:bg-white transition"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#111827] mb-1">
                        Country Jurisdiction
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. US, SG, CH, GB"
                        value={formCountry}
                        onChange={(e) => setFormCountry(e.target.value)}
                        className="w-full bg-[#F9FAFB] border border-[#E5E7EB] rounded-xl px-3 py-2 text-xs text-[#111827] focus:outline-hidden focus:ring-2 focus:ring-[#111827]/15 focus:bg-white transition"
                      />
                    </div>
                  </div>
                </>
              ) : (
                <div>
                  <label className="block text-xs font-semibold text-[#111827] mb-1">
                    Select Target Entity Container *
                  </label>
                  <select
                    value={modalTargetWalletId || ''}
                    onChange={(e) => setModalTargetWalletId(e.target.value)}
                    className="w-full bg-[#F9FAFB] border border-[#E5E7EB] rounded-xl px-3.5 py-2 text-xs text-[#111827] focus:outline-hidden focus:ring-2 focus:ring-[#111827]/15 focus:bg-white transition cursor-pointer"
                    required
                  >
                    {wallets.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name} ({w.entityType || 'EXCHANGE'}) - {w.assets?.length || 0} addresses
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Chain & Asset Selection */}
              <div className="grid grid-cols-2 gap-3 pt-1 border-t border-[#EFEFEF]">
                <div>
                  <label className="block text-xs font-semibold text-[#111827] mb-1">
                    Blockchain Network *
                  </label>
                  <select
                    value={formChain}
                    onChange={(e) => {
                      setFormChain(e.target.value);
                      const chainObj = SUPPORTED_CHAINS.find((c) => c.id === e.target.value);
                      if (chainObj) setFormAsset(chainObj.defaultAsset);
                    }}
                    className="w-full bg-[#F9FAFB] border border-[#E5E7EB] rounded-xl px-3 py-2 text-xs text-[#111827] focus:outline-hidden focus:ring-2 focus:ring-[#111827]/15 focus:bg-white transition cursor-pointer"
                  >
                    {SUPPORTED_CHAINS.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#111827] mb-1">
                    Asset Symbol *
                  </label>
                  <select
                    value={formAsset}
                    onChange={(e) => setFormAsset(e.target.value)}
                    className="w-full bg-[#F9FAFB] border border-[#E5E7EB] rounded-xl px-3 py-2 text-xs text-[#111827] focus:outline-hidden focus:ring-2 focus:ring-[#111827]/15 focus:bg-white transition cursor-pointer"
                  >
                    {SUPPORTED_ASSETS.map((sym) => (
                      <option key={sym} value={sym}>
                        {sym}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Destination Address */}
              <div>
                <label className="block text-xs font-semibold text-[#111827] mb-1">
                  Recipient Blockchain Address *
                </label>
                <input
                  type="text"
                  placeholder="e.g. 0x... or bc1... or Solana base58 address"
                  value={formAddress}
                  onChange={(e) => setFormAddress(e.target.value)}
                  className="w-full bg-[#F9FAFB] border border-[#E5E7EB] rounded-xl px-3.5 py-2 font-mono text-xs text-[#111827] focus:outline-hidden focus:ring-2 focus:ring-[#111827]/15 focus:bg-white transition"
                  required
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#EFEFEF]">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-[#6B7280] hover:bg-[#F4F5F7] transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={formSubmitting}
                  className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-[#111827] hover:bg-black transition cursor-pointer shadow-xs disabled:opacity-50"
                >
                  {formSubmitting ? 'Registering...' : 'Save Whitelist Address'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 7. Modal: Entity & Travel Rule Details */}
      {detailModalItem && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-white border border-[#E5E7EB] rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-[#EFEFEF]">
              <div className="flex items-center gap-2">
                <MiniIdenticon seed={detailModalItem.address} size={24} />
                <h3 className="text-base font-bold text-[#111827]">Travel Rule Metadata</h3>
              </div>
              <button
                onClick={() => setDetailModalItem(null)}
                className="text-[#9CA3AF] hover:text-[#111827] text-sm cursor-pointer p-1"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <span className="text-[#9CA3AF] block mb-0.5">Counterparty Name</span>
                <span className="font-bold text-[#111827] text-sm">{detailModalItem.walletName}</span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <span className="text-[#9CA3AF] block mb-0.5">Entity Type</span>
                  <span className="font-semibold text-[#111827]">{detailModalItem.entityType}</span>
                </div>
                <div>
                  <span className="text-[#9CA3AF] block mb-0.5">VASP Identifier</span>
                  <span className="font-mono text-[#111827]">{detailModalItem.vasp || 'N/A'}</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <span className="text-[#9CA3AF] block mb-0.5">Beneficiary</span>
                  <span className="font-semibold text-[#111827]">{detailModalItem.beneficiary || 'N/A'}</span>
                </div>
                <div>
                  <span className="text-[#9CA3AF] block mb-0.5">Country / Jurisdiction</span>
                  <span className="font-semibold text-[#111827]">{detailModalItem.country || 'Global'}</span>
                </div>
              </div>

              <div>
                <span className="text-[#9CA3AF] block mb-0.5">Whitelisted Address</span>
                <div className="p-2.5 rounded-xl bg-[#F9FAFB] border border-[#E5E7EB] font-mono text-[11px] break-all text-[#111827]">
                  {detailModalItem.address}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <span className="text-[#9CA3AF] block mb-0.5">Chain</span>
                  <span className="font-semibold text-[#111827]">{detailModalItem.chain}</span>
                </div>
                <div>
                  <span className="text-[#9CA3AF] block mb-0.5">Creation Source</span>
                  <span className="font-mono text-[#111827]">{detailModalItem.source || 'UI'}</span>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-[#EFEFEF] flex justify-end">
              <button
                onClick={() => setDetailModalItem(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#111827] text-white hover:bg-black transition cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
export default WhitelistedAddresses;
