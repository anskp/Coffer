/**
 * @file pages/Transfers.jsx
 * @description Institutional Transaction History & MPC Audit Ledger.
 * Redesigned to match transaction_history_institutional_custody.html.
 * Integrates real-time backend data, dynamic 24h volume & pending quorum metrics,
 * CSV export, instant client search, and centered transaction details modal.
 */

import React, { useState, useEffect, useMemo } from 'react';
import {
  Search,
  Download,
  ExternalLink,
  Copy,
  Check,
  X,
  Plus,
  RefreshCw,
  CheckCircle2,
  Clock,
  AlertCircle,
  Radio,
  Building2,
  Wallet,
  ShieldCheck,
  ArrowRight,
  Filter,
} from 'lucide-react';
import { fetchTransfers, fetchVaults, createTransfer } from '../services/api';
import { AssetIcon } from '../components/CryptoIcons';
import { formatBalance } from '../utils/formatters';

const ASSET_PRICES_APPROX = {
  BTC: 91450,
  ETH: 3120,
  SOL: 215,
  USDC: 1.0,
  USDT: 1.0,
  POL: 0.45,
  MATIC: 0.45,
};

export function Transfers({ onTransferClick }) {
  const [transfers, setTransfers] = useState([]);
  const [metrics, setMetrics] = useState({
    settledVolume24hUsd: 0,
    pendingQuorumCount: 0,
    totalCount: 0,
  });
  const [vaults, setVaults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [assetFilter, setAssetFilter] = useState('ALL');

  // Transaction Details Modal
  const [selectedTxn, setSelectedTxn] = useState(null);

  // Transfer Initiation Modal
  const [showInitiateModal, setShowInitiateModal] = useState(false);
  const [selectedVaultId, setSelectedVaultId] = useState('');
  const [selectedAsset, setSelectedAsset] = useState('ETH');
  const [destinationType, setDestinationType] = useState('VAULT'); // 'VAULT' | 'ADDRESS'
  const [targetVaultId, setTargetVaultId] = useState('');
  const [destinationAddress, setDestinationAddress] = useState('');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [feeLevel, setFeeLevel] = useState('MEDIUM');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);

  // Copy feedback state
  const [copyFeedback, setCopyFeedback] = useState('');

  const handleCopy = (text, label) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopyFeedback(label || text);
    setTimeout(() => setCopyFeedback(''), 2000);
  };

  // Filter out the source vault from destination options
  const targetVaults = vaults.filter((v) => v.id !== selectedVaultId);

  useEffect(() => {
    if (targetVaults.length > 0) {
      if (!targetVaultId || targetVaultId === selectedVaultId) {
        setTargetVaultId(targetVaults[0].id);
      }
    } else {
      setDestinationType('ADDRESS');
    }
  }, [selectedVaultId, vaults]);

  const targetVault = targetVaults.find((v) => v.id === targetVaultId);
  const isEvmAsset = selectedAsset === 'ETH' || selectedAsset === 'USDC' || selectedAsset === 'USDT';
  const targetWallet =
    targetVault?.wallets?.find((w) => w.assetId === selectedAsset) ||
    (isEvmAsset
      ? targetVault?.wallets?.find(
          (w) =>
            w.chainKey?.includes('sepolia') ||
            w.chainKey?.includes('ethereum') ||
            w.assetId === 'ETH'
        )
      : null);
  const resolvedTargetAddress = targetWallet?.addresses?.[0]?.address || '';

  const loadData = async () => {
    try {
      setLoading(true);
      const [txRes, vaultList] = await Promise.all([
        fetchTransfers('', 'ALL'),
        fetchVaults().catch(() => []),
      ]);

      if (txRes && txRes.items) {
        setTransfers(txRes.items);
        if (txRes.metrics) setMetrics(txRes.metrics);
      } else if (Array.isArray(txRes)) {
        setTransfers(txRes);
      }

      const vList = Array.isArray(vaultList) ? vaultList : [];
      setVaults(vList);
      if (vList.length > 0 && !selectedVaultId) {
        setSelectedVaultId(vList[0].id);
        if (vList.length > 1) {
          setTargetVaultId(vList[1].id);
        }
      }
    } catch (err) {
      console.error('Failed to load transfers:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    const interval = setInterval(() => {
      fetchTransfers('', 'ALL')
        .then((res) => {
          if (res && res.items) {
            setTransfers(res.items);
            if (res.metrics) setMetrics(res.metrics);
          } else if (Array.isArray(res)) {
            setTransfers(res);
          }
        })
        .catch(() => {});
    }, 6000);
    return () => clearInterval(interval);
  }, []);

  // Compute status counts dynamically from all records
  const statusCounts = useMemo(() => {
    const counts = {
      ALL: transfers.length,
      COMPLETED: 0,
      PENDING: 0,
      BROADCASTING: 0,
      FAILED: 0,
    };
    transfers.forEach((tx) => {
      const s = (tx.status || '').toUpperCase();
      if (s === 'COMPLETED' || s === 'CONFIRMED' || s === 'SETTLED') counts.COMPLETED += 1;
      else if (s === 'PENDING' || s === 'PENDING_APPROVAL' || s === 'SIGNING') counts.PENDING += 1;
      else if (s === 'BROADCASTING' || s === 'BROADCAST' || s === 'SUBMITTED') counts.BROADCASTING += 1;
      else if (s === 'FAILED' || s === 'REJECTED' || s === 'CANCELLED') counts.FAILED += 1;
    });
    return counts;
  }, [transfers]);

  // Client-side filtering across search, status, and asset
  const filteredTransfers = useMemo(() => {
    return transfers.filter((tx) => {
      // 1. Status Filter
      if (statusFilter !== 'ALL') {
        const s = (tx.status || '').toUpperCase();
        if (statusFilter === 'COMPLETED' && !(s === 'COMPLETED' || s === 'CONFIRMED' || s === 'SETTLED')) return false;
        if (statusFilter === 'PENDING' && !(s === 'PENDING' || s === 'PENDING_APPROVAL' || s === 'SIGNING')) return false;
        if (statusFilter === 'BROADCASTING' && !(s === 'BROADCASTING' || s === 'BROADCAST' || s === 'SUBMITTED')) return false;
        if (statusFilter === 'FAILED' && !(s === 'FAILED' || s === 'REJECTED' || s === 'CANCELLED')) return false;
      }

      // 2. Asset Filter
      if (assetFilter !== 'ALL') {
        const assetSym = (tx.assetId || tx.assetSymbol || '').toUpperCase();
        if (!assetSym.includes(assetFilter.toUpperCase())) return false;
      }

      // 3. Search Filter
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const assetStr = (tx.assetId || tx.assetSymbol || '').toLowerCase();
        const vaultStr = (tx.vaultAccount?.name || tx.sourceVault?.name || '').toLowerCase();
        const destStr = (tx.destinationAddress || tx.destinationName || '').toLowerCase();
        const hashStr = (tx.txHash || tx.id || '').toLowerCase();
        const noteStr = (tx.note || '').toLowerCase();
        return (
          assetStr.includes(q) ||
          vaultStr.includes(q) ||
          destStr.includes(q) ||
          hashStr.includes(q) ||
          noteStr.includes(q)
        );
      }

      return true;
    });
  }, [transfers, statusFilter, assetFilter, search]);

  // Export CSV handler
  const handleExportCsv = () => {
    if (filteredTransfers.length === 0) {
      alert('No transactions available to export in current filter.');
      return;
    }

    const headers = [
      'ID',
      'Asset',
      'Source Vault',
      'Destination',
      'Destination Type',
      'Amount',
      'Fee Limit',
      'Status',
      'Sub Status',
      'Tx Hash',
      'Confirmations',
      'Created At (UTC)',
    ];

    const rows = filteredTransfers.map((tx) => [
      `"${tx.id || ''}"`,
      `"${tx.assetId || tx.assetSymbol || ''}"`,
      `"${tx.vaultAccount?.name || 'Vault'}"`,
      `"${tx.destinationAddress || ''}"`,
      `"${tx.destinationType || ''}"`,
      `"${tx.amount || '0'}"`,
      `"${tx.feeLimit || ''}"`,
      `"${tx.status || ''}"`,
      `"${tx.subStatus || ''}"`,
      `"${tx.txHash || ''}"`,
      `"${tx.confirmations || 0}"`,
      `"${tx.createdAt ? new Date(tx.createdAt).toISOString() : ''}"`,
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `coffer_transactions_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Initiate Transfer submission
  const handleInitiateTransfer = async (e) => {
    e.preventDefault();
    setSubmitError(null);

    let finalDestAddress = destinationAddress.trim();
    if (destinationType === 'VAULT') {
      if (!resolvedTargetAddress) {
        setSubmitError(`Target vault "${targetVault?.name}" has no deposit address for ${selectedAsset}`);
        return;
      }
      finalDestAddress = resolvedTargetAddress;
    }

    if (!finalDestAddress) {
      setSubmitError('Destination address or vault is required');
      return;
    }

    try {
      setIsSubmitting(true);
      await createTransfer({
        vaultAccountId: selectedVaultId,
        sourceVaultId: selectedVaultId,
        destinationVaultId: destinationType === 'VAULT' ? targetVaultId : undefined,
        destinationType: destinationType === 'VAULT' ? 'VAULT_ACCOUNT' : 'ONE_TIME_ADDRESS',
        destinationAddress: finalDestAddress,
        assetId: selectedAsset,
        amount,
        note,
        feeLevel,
      });
      setShowInitiateModal(false);
      setDestinationAddress('');
      setAmount('');
      setNote('');
      await loadData();
    } catch (err) {
      setSubmitError(err.message || 'Transfer initiation failed');
    } finally {
      setIsSubmitting(false);
    }
  };

  const getExplorerUrl = (txHash, chainKey) => {
    if (!txHash) return '#';
    const cleanHash = txHash.startsWith('0x') ? txHash : `0x${txHash}`;
    if (chainKey?.includes('sepolia')) {
      return `https://sepolia.etherscan.io/tx/${cleanHash}`;
    }
    if (chainKey?.includes('ethereum')) {
      return `https://etherscan.io/tx/${cleanHash}`;
    }
    if (chainKey?.includes('polygon')) {
      return `https://polygonscan.com/tx/${cleanHash}`;
    }
    if (chainKey?.includes('solana')) {
      return `https://solscan.io/tx/${txHash}?cluster=devnet`;
    }
    if (chainKey?.includes('bitcoin')) {
      return `https://mempool.space/testnet/tx/${txHash}`;
    }
    return `https://sepolia.etherscan.io/tx/${cleanHash}`;
  };

  const renderStatusBadge = (status) => {
    const s = (status || '').toUpperCase();
    if (s === 'COMPLETED' || s === 'CONFIRMED' || s === 'SETTLED') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
          <span>COMPLETED</span>
        </span>
      );
    }
    if (s === 'PENDING' || s === 'PENDING_APPROVAL' || s === 'SIGNING') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
          <Clock className="w-3 h-3 text-amber-600" />
          <span>PENDING QUORUM</span>
        </span>
      );
    }
    if (s === 'BROADCASTING' || s === 'BROADCAST' || s === 'SUBMITTED') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
          <span className="w-1.5 h-1.5 rounded-full bg-blue-600 animate-ping" />
          <span>BROADCASTING</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
        <AlertCircle className="w-3 h-3 text-rose-600" />
        <span>FAILED</span>
      </span>
    );
  };

  const calculateUsdValue = (assetId, amountNum) => {
    const cleanSym = (assetId || 'ETH').toUpperCase();
    const price = ASSET_PRICES_APPROX[cleanSym] || 0;
    const num = parseFloat(amountNum) || 0;
    const val = num * price;
    return val > 0
      ? `$${val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
      : '$0.00';
  };

  const formatRelativeTime = (timestamp) => {
    if (!timestamp) return 'Just now';
    const diffMs = Date.now() - new Date(timestamp).getTime();
    const diffSec = Math.floor(diffMs / 1000);
    const diffMin = Math.floor(diffSec / 60);
    const diffHr = Math.floor(diffMin / 60);
    const diffDays = Math.floor(diffHr / 24);

    if (diffSec < 60) return `${Math.max(1, diffSec)}s ago`;
    if (diffMin < 60) return `${diffMin}m ago`;
    if (diffHr < 24) return `${diffHr}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return new Date(timestamp).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  return (
    <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-8 py-6 sm:py-8 bg-white text-[#111827]">
      {/* Page Title Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-[#EFEFEF]">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-[20px] font-semibold tracking-tight text-[#111827]">Transaction History</h1>
            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#F4F5F7] text-gray-600 border border-[#EFEFEF]">
              MPC Audit Ledger
            </span>
          </div>
          <p className="text-[13px] text-gray-500 mt-1">
            Real-time institutional custody settlement log, on-chain confirmations, and multi-party quorum approvals.
          </p>
        </div>

        {/* Summary Quick Metrics + Initiate Action */}
        <div className="flex flex-wrap items-center gap-3 self-start sm:self-auto">
          <div className="px-3.5 py-2 rounded-lg border border-[#EFEFEF] bg-white">
            <div className="text-[10.5px] font-medium text-gray-400 uppercase tracking-wider">24h Settled Volume</div>
            <div className="text-[14px] font-semibold text-[#111827] mt-0.5 tabular-nums">
              ${(metrics.settledVolume24hUsd || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
          </div>
          <div className="px-3.5 py-2 rounded-lg border border-[#EFEFEF] bg-white">
            <div className="text-[10.5px] font-medium text-gray-400 uppercase tracking-wider">Pending Quorum</div>
            <div className="text-[14px] font-semibold text-amber-600 mt-0.5 tabular-nums">
              {statusCounts.PENDING} {statusCounts.PENDING === 1 ? 'Transaction' : 'Transactions'}
            </div>
          </div>

          <button
            onClick={() => (onTransferClick ? onTransferClick() : setShowInitiateModal(true))}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#111827] hover:bg-black text-white text-[13px] font-semibold transition cursor-pointer shadow-xs"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>Initiate Transfer</span>
          </button>
        </div>
      </div>

      {/* Top Filter & Action Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3.5 py-4 border-b border-[#EFEFEF]">
        {/* Status Filter Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto pb-1 lg:pb-0" role="tablist">
          {[
            { id: 'ALL', label: 'All', count: statusCounts.ALL },
            { id: 'COMPLETED', label: 'Completed', count: statusCounts.COMPLETED },
            { id: 'PENDING', label: 'Pending', count: statusCounts.PENDING },
            { id: 'BROADCASTING', label: 'Broadcasting', count: statusCounts.BROADCASTING, pulse: true },
            { id: 'FAILED', label: 'Failed', count: statusCounts.FAILED },
          ].map((tab) => {
            const isActive = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setStatusFilter(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[12.5px] font-medium transition cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'bg-[#111827] text-white shadow-xs'
                    : 'bg-[#F4F5F7] text-gray-600 hover:text-[#111827] hover:bg-[#EAECEF]'
                }`}
              >
                {tab.pulse && <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />}
                <span>{tab.label}</span>
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10.5px] font-mono ${
                    isActive ? 'bg-white/20 text-white' : 'bg-white text-gray-600'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Search, Chain/Asset Dropdown & Export CSV */}
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5">
          {/* Search Input */}
          <div className="relative flex-1 sm:w-72">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search asset, vault, destination, hash..."
              className="w-full pl-9 pr-8 py-1.5 text-[13px] bg-white border border-[#EFEFEF] rounded-lg text-[#111827] placeholder-gray-400 focus:outline-hidden focus:border-gray-400 transition"
            />
            {search && (
              <button
                onClick={() => setSearch('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700 p-0.5"
                title="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Asset Filter Select */}
          <div className="relative">
            <select
              value={assetFilter}
              onChange={(e) => setAssetFilter(e.target.value)}
              aria-label="Filter by Asset"
              className="appearance-none pl-3 pr-8 py-1.5 text-[13px] font-medium bg-white border border-[#EFEFEF] rounded-lg text-gray-700 hover:border-gray-300 focus:outline-hidden focus:border-gray-400 transition cursor-pointer"
            >
              <option value="ALL">All Assets & Chains</option>
              <option value="BTC">BTC · Bitcoin</option>
              <option value="ETH">ETH · Ethereum</option>
              <option value="USDC">USDC · Stablecoin</option>
              <option value="USDT">USDT · Stablecoin</option>
              <option value="SOL">SOL · Solana</option>
              <option value="POL">POL · Polygon</option>
            </select>
            <Filter className="w-3.5 h-3.5 text-gray-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {/* Export CSV Button */}
          <button
            onClick={handleExportCsv}
            type="button"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[13px] font-medium text-gray-700 bg-white border border-[#EFEFEF] rounded-lg hover:bg-[#F4F5F7] hover:text-[#111827] transition cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 text-gray-500" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Hairline-Separated Table */}
      <div className="w-full overflow-x-auto border-b border-[#EFEFEF]">
        <table className="w-full text-left border-collapse min-w-[1040px]">
          <thead>
            <tr className="border-b border-[#EFEFEF] text-[11px] font-semibold uppercase tracking-wider text-gray-400 bg-white">
              <th className="py-3 pl-3 pr-3 font-semibold">Asset</th>
              <th className="py-3 px-3 font-semibold">Source</th>
              <th className="py-3 px-3 font-semibold">Destination</th>
              <th className="py-3 px-3 font-semibold text-right">Amount</th>
              <th className="py-3 px-3 font-semibold">Status</th>
              <th className="py-3 px-3 font-semibold">Txn</th>
              <th className="py-3 pl-3 pr-3 font-semibold text-right">Time</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFEFEF] text-[13px]">
            {filteredTransfers.length > 0 ? (
              filteredTransfers.map((tx) => {
                const assetSym = tx.assetId || tx.assetSymbol || 'ETH';
                const vaultName = tx.vaultAccount?.name || tx.sourceVault?.name || 'Primary Vault';
                const destAddress = tx.destinationAddress || '';
                const destName = tx.destinationName || '';
                const displayDest = destName || (destAddress ? `${destAddress.slice(0, 6)}...${destAddress.slice(-4)}` : '—');
                const chainKey = tx.chainKey || 'ethereum-sepolia';
                const explorerUrl = getExplorerUrl(tx.txHash, chainKey);
                const shortHash = tx.txHash ? `${tx.txHash.slice(0, 6)}...${tx.txHash.slice(-4)}` : '—';

                return (
                  <tr
                    key={tx.id}
                    onClick={() => setSelectedTxn(tx)}
                    className="hover:bg-[#F9FAFB] transition-colors cursor-pointer group"
                  >
                    {/* Asset */}
                    <td className="py-3.5 pl-3 pr-3">
                      <div className="flex items-center gap-2.5">
                        <AssetIcon symbol={assetSym} size={28} />
                        <div>
                          <div className="font-semibold text-[#111827]">{assetSym}</div>
                          <div className="text-[11px] text-gray-400">{chainKey.replace('-', ' ')}</div>
                        </div>
                      </div>
                    </td>

                    {/* Source */}
                    <td className="py-3.5 px-3">
                      <div className="flex items-center gap-1.5">
                        <span className="font-medium text-[#111827]">{vaultName}</span>
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#F4F5F7] text-gray-500 border border-[#EFEFEF]">
                          VAULT
                        </span>
                      </div>
                    </td>

                    {/* Destination */}
                    <td className="py-3.5 px-3">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-[12px] text-gray-700">{displayDest}</span>
                        {destAddress && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleCopy(destAddress, `dest-${tx.id}`);
                            }}
                            className="p-1 rounded text-gray-400 hover:text-gray-700 hover:bg-[#F4F5F7] transition"
                            title="Copy destination address"
                          >
                            {copyFeedback === `dest-${tx.id}` ? (
                              <Check className="w-3 h-3 text-emerald-600" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                          </button>
                        )}
                      </div>
                    </td>

                    {/* Amount */}
                    <td className="py-3.5 px-3 text-right">
                      <div className="font-semibold text-[#111827] tabular-nums">
                        {tx.amount} {assetSym}
                      </div>
                      <div className="text-[11px] text-gray-400 tabular-nums">
                        {calculateUsdValue(assetSym, tx.amount)}
                      </div>
                    </td>

                    {/* Status */}
                    <td className="py-3.5 px-3">{renderStatusBadge(tx.status)}</td>

                    {/* Txn */}
                    <td className="py-3.5 px-3">
                      {tx.txHash ? (
                        <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                          <a
                            href={explorerUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-mono text-[12px] text-gray-600 hover:text-[#111827] transition"
                          >
                            <span>{shortHash}</span>
                            <ExternalLink className="w-3 h-3 opacity-60 group-hover:opacity-100" />
                          </a>
                          <button
                            onClick={() => handleCopy(tx.txHash, `hash-${tx.id}`)}
                            className="p-1 rounded text-gray-400 hover:text-gray-700 hover:bg-[#F4F5F7] transition"
                            title="Copy transaction hash"
                          >
                            {copyFeedback === `hash-${tx.id}` ? (
                              <Check className="w-3 h-3 text-emerald-600" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                          </button>
                        </div>
                      ) : (
                        <span className="font-mono text-[12px] text-gray-400">—</span>
                      )}
                    </td>

                    {/* Time */}
                    <td className="py-3.5 pl-3 pr-3 text-right">
                      <div className="text-[12px] text-gray-500 font-medium" title={tx.createdAt ? new Date(tx.createdAt).toUTCString() : ''}>
                        {formatRelativeTime(tx.createdAt)}
                      </div>
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan="7" className="py-16 px-4 text-center">
                  <div className="w-10 h-10 rounded-full bg-[#F4F5F7] border border-[#EFEFEF] flex items-center justify-center mx-auto mb-3 text-gray-400">
                    <Search className="w-5 h-5" />
                  </div>
                  <p className="text-[14px] font-medium text-[#111827]">No matching transactions found</p>
                  <p className="text-[13px] text-gray-500 mt-1">
                    Adjust your status tab, asset filter, or search query to view custody records.
                  </p>
                  {(statusFilter !== 'ALL' || assetFilter !== 'ALL' || search) && (
                    <button
                      onClick={() => {
                        setStatusFilter('ALL');
                        setAssetFilter('ALL');
                        setSearch('');
                      }}
                      className="mt-4 inline-flex items-center px-3 py-1.5 text-[12px] font-medium text-gray-700 bg-[#F4F5F7] hover:bg-gray-200/70 rounded-lg transition cursor-pointer"
                    >
                      Reset all filters
                    </button>
                  )}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Footer Info */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-4 text-[12px] text-gray-500">
        <div>
          Showing {filteredTransfers.length} of {transfers.length} transactions
        </div>
        <div className="flex items-center gap-2">
          <span className="text-gray-400">UTC Institutional Ledger Time</span>
          <span className="text-gray-300">•</span>
          <span className="text-emerald-600 font-medium flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            Live Sync Active
          </span>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* Centered Transaction Details Modal Overlay                                 */}
      {/* ========================================================================= */}
      {selectedTxn && (
        <div
          className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-fadeIn"
          onClick={() => setSelectedTxn(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="w-full max-w-2xl bg-white border border-[#EFEFEF] rounded-2xl shadow-2xl overflow-hidden my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#EFEFEF]">
              <div className="flex items-center gap-3">
                <AssetIcon symbol={selectedTxn.assetId || selectedTxn.assetSymbol} size={36} />
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-[16px] font-bold text-[#111827]">Transaction Details</h2>
                    <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-[#F4F5F7] text-gray-600 border border-[#EFEFEF]">
                      {(selectedTxn.id || '').slice(0, 8)}
                    </span>
                  </div>
                  <p className="text-[12px] text-gray-500 mt-0.5">
                    {selectedTxn.chainKey || 'ethereum-sepolia'} · {selectedTxn.txType === 2 ? 'EIP-1559 Dynamic Fee' : 'Legacy Transfer'}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSelectedTxn(null)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-[#F4F5F7] transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="px-6 py-5 space-y-5 max-h-[75vh] overflow-y-auto">
              {/* Settlement Amount Card */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-4 rounded-xl bg-[#FAFAFA] border border-[#EFEFEF]">
                <div>
                  <div className="text-[10.5px] font-semibold uppercase tracking-wider text-gray-400">
                    Settlement Amount
                  </div>
                  <div className="text-[22px] font-bold text-[#111827] tracking-tight mt-0.5 tabular-nums">
                    {selectedTxn.amount} {selectedTxn.assetId || selectedTxn.assetSymbol}
                  </div>
                  <div className="text-[12.5px] text-gray-500 tabular-nums mt-0.5">
                    {calculateUsdValue(selectedTxn.assetId || selectedTxn.assetSymbol, selectedTxn.amount)}
                  </div>
                </div>
                <div className="flex flex-col sm:items-end gap-1.5">
                  <div>{renderStatusBadge(selectedTxn.status)}</div>
                  <div className="text-[11px] font-medium text-gray-500">
                    {selectedTxn.destinationType === 'VAULT_ACCOUNT' ? 'Internal Vault Transfer' : 'Outbound MPC Settlement'}
                  </div>
                </div>
              </div>

              {/* Custody Transfer Route */}
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-gray-400 mb-2">
                  Custody Transfer Route
                </div>
                <div className="rounded-xl border border-[#EFEFEF] bg-white divide-y divide-[#EFEFEF]">
                  {/* From */}
                  <div className="p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-medium uppercase tracking-wider text-gray-400">From</span>
                        <span className="text-[13px] font-semibold text-[#111827]">
                          {selectedTxn.vaultAccount?.name || 'Primary Vault'}
                        </span>
                        <span className="font-mono text-[10.5px] px-1.5 py-0.5 rounded bg-[#F4F5F7] text-gray-600 border border-[#EFEFEF]">
                          SOURCE VAULT
                        </span>
                      </div>
                      <div className="font-mono text-[12px] text-gray-500 mt-1 break-all">
                        {selectedTxn.sourceWallet?.addresses?.[0]?.address || 'Treasury Custody Address'}
                      </div>
                    </div>
                    {selectedTxn.sourceWallet?.addresses?.[0]?.address && (
                      <button
                        onClick={() => handleCopy(selectedTxn.sourceWallet?.addresses?.[0]?.address, 'modal-source')}
                        className="self-start sm:self-center shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium text-gray-600 bg-[#F4F5F7] hover:bg-gray-200/70 rounded-md transition cursor-pointer"
                      >
                        {copyFeedback === 'modal-source' ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                        <span>Copy</span>
                      </button>
                    )}
                  </div>

                  {/* To */}
                  <div className="p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[11px] font-medium uppercase tracking-wider text-gray-400">To</span>
                        <span className="text-[13px] font-semibold text-[#111827]">
                          {selectedTxn.destinationName || 'External Counterparty'}
                        </span>
                        <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#F4F5F7] text-gray-600 border border-[#EFEFEF]">
                          {selectedTxn.destinationType || 'ONE_TIME_ADDRESS'}
                        </span>
                      </div>
                      <div className="font-mono text-[12px] text-gray-500 mt-1 break-all">
                        {selectedTxn.destinationAddress || '—'}
                      </div>
                    </div>
                    {selectedTxn.destinationAddress && (
                      <button
                        onClick={() => handleCopy(selectedTxn.destinationAddress, 'modal-dest')}
                        className="self-start sm:self-center shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium text-gray-600 bg-[#F4F5F7] hover:bg-gray-200/70 rounded-md transition cursor-pointer"
                      >
                        {copyFeedback === 'modal-dest' ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                        <span>Copy</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* On-Chain & Custody Metadata Grid */}
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-gray-400 mb-2">
                  On-Chain & Custody Metadata
                </div>
                <div className="rounded-xl border border-[#EFEFEF] divide-y divide-[#EFEFEF] text-[12px]">
                  {/* Full Tx Hash */}
                  <div className="px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <span className="text-gray-500 shrink-0">Transaction Hash</span>
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono text-[#111827] truncate">
                        {selectedTxn.txHash || 'Pending confirmation'}
                      </span>
                      {selectedTxn.txHash && (
                        <>
                          <button
                            onClick={() => handleCopy(selectedTxn.txHash, 'modal-hash')}
                            className="shrink-0 p-1 rounded hover:bg-[#F4F5F7] text-gray-500 hover:text-[#111827] transition"
                            title="Copy full hash"
                          >
                            {copyFeedback === 'modal-hash' ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                          </button>
                          <a
                            href={getExplorerUrl(selectedTxn.txHash, selectedTxn.chainKey)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#F4F5F7] hover:bg-gray-200/70 text-gray-700 font-medium text-[11px] transition"
                          >
                            <span>Explorer</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Internal ID & Block Height */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-[#EFEFEF]">
                    <div className="px-3.5 py-2.5 flex items-center justify-between">
                      <span className="text-gray-500">Internal Intent ID</span>
                      <span className="font-mono font-medium text-[#111827]">{(selectedTxn.id || '').slice(0, 12)}...</span>
                    </div>
                    <div className="px-3.5 py-2.5 flex items-center justify-between">
                      <span className="text-gray-500">Block Height</span>
                      <span className="font-mono text-[#111827]">{selectedTxn.blockNumber || 'Pending'}</span>
                    </div>
                  </div>

                  {/* Confirmations & Network Fee */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-[#EFEFEF]">
                    <div className="px-3.5 py-2.5 flex items-center justify-between">
                      <span className="text-gray-500">Confirmations</span>
                      <span className="font-medium text-[#111827]">{selectedTxn.confirmations || 0}</span>
                    </div>
                    <div className="px-3.5 py-2.5 flex items-center justify-between">
                      <span className="text-gray-500">Network Gas Fee</span>
                      <span className="font-mono text-[#111827]">{selectedTxn.feeLimit || '0.00035'} {selectedTxn.assetId || 'ETH'}</span>
                    </div>
                  </div>

                  {/* UTC Timestamp */}
                  <div className="px-3.5 py-2.5 flex items-center justify-between">
                    <span className="text-gray-500">Timestamp (UTC)</span>
                    <span className="text-[#111827] font-medium">
                      {selectedTxn.createdAt ? new Date(selectedTxn.createdAt).toUTCString() : '—'}
                    </span>
                  </div>
                </div>
              </div>

              {/* MPC Signing & Policy Approval Log */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                    MPC Signing & Policy Approval Log
                  </span>
                  <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#F4F5F7] text-gray-700 border border-[#EFEFEF]">
                    Quorum: 2-of-3 Hardware Enforced
                  </span>
                </div>
                <div className="rounded-xl border border-[#EFEFEF] divide-y divide-[#EFEFEF] bg-white text-[12px]">
                  <div className="p-3 flex items-start gap-3">
                    <div className="w-2 h-2 rounded-full bg-emerald-500 mt-1.5 shrink-0" />
                    <div>
                      <div className="font-semibold text-[#111827]">Transfer Intent Registered</div>
                      <p className="text-gray-500 text-[11px]">
                        Initiated by Console Operator · Policy Engine checked against spend limits.
                      </p>
                    </div>
                  </div>
                  <div className="p-3 flex items-start gap-3">
                    <div className="w-2 h-2 rounded-full bg-emerald-500 mt-1.5 shrink-0" />
                    <div>
                      <div className="font-semibold text-[#111827]">MPC Quorum Threshold Achieved (2/3)</div>
                      <p className="text-gray-500 text-[11px]">
                        Multi-party signing shares validated across distributed HSM nodes.
                      </p>
                    </div>
                  </div>
                  {selectedTxn.status === 'COMPLETED' ? (
                    <div className="p-3 flex items-start gap-3 bg-emerald-50/30">
                      <div className="w-2 h-2 rounded-full bg-emerald-500 mt-1.5 shrink-0" />
                      <div>
                        <div className="font-semibold text-emerald-800">On-Chain Finality Reached</div>
                        <p className="text-emerald-700 text-[11px]">
                          Transaction broadcasted to mempool and successfully mined with 3+ confirmations.
                        </p>
                      </div>
                    </div>
                  ) : selectedTxn.status === 'FAILED' ? (
                    <div className="p-3 flex items-start gap-3 bg-rose-50/40">
                      <div className="w-2 h-2 rounded-full bg-rose-500 mt-1.5 shrink-0" />
                      <div>
                        <div className="font-semibold text-rose-800">Settlement Reverted / Cancelled</div>
                        <p className="text-rose-700 text-[11px]">
                          {selectedTxn.failureReason || 'Transaction execution failed or policy limits exceeded.'}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="p-3 flex items-start gap-3 bg-blue-50/40">
                      <div className="w-2 h-2 rounded-full bg-blue-500 mt-1.5 shrink-0 animate-ping" />
                      <div>
                        <div className="font-semibold text-blue-800">Mempool Propagation in Progress</div>
                        <p className="text-blue-700 text-[11px]">Awaiting inclusion into next block by network validators.</p>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-3.5 bg-[#FAFAFA] border-t border-[#EFEFEF] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
              <div className="text-[12px] text-gray-500 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>Cryptographically signed via Coffer MPC-CMP Engine</span>
              </div>
              <button
                onClick={() => setSelectedTxn(null)}
                className="px-4 py-1.5 rounded-lg bg-white border border-[#EFEFEF] hover:bg-[#F4F5F7] text-gray-700 text-[12.5px] font-semibold transition cursor-pointer"
              >
                Close Audit Record
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* Transfer Initiation Modal                                                 */}
      {/* ========================================================================= */}
      {showInitiateModal && (
        <div
          className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto animate-fadeIn"
          onClick={() => setShowInitiateModal(false)}
        >
          <div
            className="w-full max-w-lg max-h-[92vh] sm:max-h-[88vh] flex flex-col bg-white border border-[#EFEFEF] rounded-2xl shadow-2xl overflow-hidden my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-[#EFEFEF] shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-[#111827] text-white">
                  <Plus className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-[16px] font-bold text-[#111827]">Initiate Outbound Transfer</h3>
                  <p className="text-[12px] text-gray-500">Requires multi-party quorum approval (2-of-3 threshold)</p>
                </div>
              </div>
              <button
                onClick={() => setShowInitiateModal(false)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-[#F4F5F7] transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleInitiateTransfer} className="flex flex-col flex-1 min-h-0 overflow-hidden">
              <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-4 space-y-4">
              {submitError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-[12px] flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{submitError}</span>
                </div>
              )}

              {/* Source Vault */}
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-1.5">
                  Source Vault Account
                </label>
                <select
                  value={selectedVaultId}
                  onChange={(e) => setSelectedVaultId(e.target.value)}
                  className="w-full px-3.5 py-2 text-[13px] bg-white border border-[#EFEFEF] rounded-xl text-[#111827] focus:outline-hidden focus:border-gray-400 transition"
                  required
                >
                  {vaults.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name} ({v.vaultType || 'TREASURY'})
                    </option>
                  ))}
                </select>
              </div>

              {/* Asset & Amount */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-1.5">
                    Asset
                  </label>
                  <select
                    value={selectedAsset}
                    onChange={(e) => setSelectedAsset(e.target.value)}
                    className="w-full px-3.5 py-2 text-[13px] bg-white border border-[#EFEFEF] rounded-xl text-[#111827] focus:outline-hidden focus:border-gray-400 transition"
                  >
                    <option value="ETH">ETH (Sepolia)</option>
                    <option value="BTC">BTC (Bitcoin Testnet)</option>
                    <option value="USDC">USDC (Stablecoin)</option>
                    <option value="USDT">USDT (Stablecoin)</option>
                    <option value="SOL">SOL (Solana)</option>
                    <option value="POL">POL (Polygon)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-1.5">
                    Amount
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="0.00"
                    className="w-full px-3.5 py-2 text-[13px] bg-white border border-[#EFEFEF] rounded-xl text-[#111827] placeholder-gray-400 focus:outline-hidden focus:border-gray-400 transition"
                    required
                  />
                </div>
              </div>

              {/* Destination Type Radio */}
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-1.5">
                  Destination Type
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setDestinationType('VAULT')}
                    className={`px-3 py-2 rounded-xl text-[12.5px] font-medium border flex items-center justify-center gap-2 transition cursor-pointer ${
                      destinationType === 'VAULT'
                        ? 'bg-[#111827] text-white border-[#111827]'
                        : 'bg-white text-gray-600 border-[#EFEFEF] hover:bg-[#F4F5F7]'
                    }`}
                  >
                    <Building2 className="w-3.5 h-3.5" />
                    <span>Internal Vault</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDestinationType('ADDRESS')}
                    className={`px-3 py-2 rounded-xl text-[12.5px] font-medium border flex items-center justify-center gap-2 transition cursor-pointer ${
                      destinationType === 'ADDRESS'
                        ? 'bg-[#111827] text-white border-[#111827]'
                        : 'bg-white text-gray-600 border-[#EFEFEF] hover:bg-[#F4F5F7]'
                    }`}
                  >
                    <Wallet className="w-3.5 h-3.5" />
                    <span>External Address</span>
                  </button>
                </div>
              </div>

              {/* Destination Selection / Input */}
              {destinationType === 'VAULT' ? (
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-1.5">
                    Target Vault
                  </label>
                  <select
                    value={targetVaultId}
                    onChange={(e) => setTargetVaultId(e.target.value)}
                    className="w-full px-3.5 py-2 text-[13px] bg-white border border-[#EFEFEF] rounded-xl text-[#111827] focus:outline-hidden focus:border-gray-400 transition"
                  >
                    {targetVaults.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name}
                      </option>
                    ))}
                  </select>
                  {resolvedTargetAddress && (
                    <p className="mt-1 font-mono text-[11px] text-gray-500 truncate">
                      Resolved address: {resolvedTargetAddress}
                    </p>
                  )}
                </div>
              ) : (
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-1.5">
                    Destination Address
                  </label>
                  <input
                    type="text"
                    value={destinationAddress}
                    onChange={(e) => setDestinationAddress(e.target.value)}
                    placeholder="0x... or bc1..."
                    className="w-full px-3.5 py-2 text-[13px] font-mono bg-white border border-[#EFEFEF] rounded-xl text-[#111827] placeholder-gray-400 focus:outline-hidden focus:border-gray-400 transition"
                    required
                  />
                </div>
              )}

              {/* Note / Memo */}
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-1.5">
                  Transfer Note / Audit Memo
                </label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="e.g. Treasury rebalance to cold storage"
                  className="w-full px-3.5 py-2 text-[13px] bg-white border border-[#EFEFEF] rounded-xl text-[#111827] placeholder-gray-400 focus:outline-hidden focus:border-gray-400 transition"
                />
              </div>

              </div>

              {/* Sticky Submit Footer */}
              <div className="px-5 sm:px-6 py-3.5 bg-[#FAFAFA] border-t border-[#EFEFEF] flex items-center justify-end gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowInitiateModal(false)}
                  className="px-4 py-2 rounded-xl text-[12.5px] font-medium text-gray-600 hover:bg-[#F4F5F7] transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 rounded-xl bg-[#111827] hover:bg-black text-white text-[12.5px] font-semibold transition cursor-pointer disabled:opacity-50 flex items-center gap-2"
                >
                  {isSubmitting ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5 stroke-[2.5]" />}
                  <span>Broadcast Intent</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
