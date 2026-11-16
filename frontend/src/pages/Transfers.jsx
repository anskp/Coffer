/**
 * @file pages/Transfers.jsx
 * @description Institutional Custody Transfers & Settlements Screen.
 * Uses clean line-based institutional design with high-contrast visible typography and zero black card styles.
 */

import React, { useState, useEffect } from 'react';
import {
  ArrowLeftRight,
  Plus,
  Search,
  Filter,
  CheckCircle2,
  Clock,
  AlertCircle,
  ExternalLink,
  RefreshCw,
  Send,
  Building2,
  Wallet,
  Copy,
  Check,
} from 'lucide-react';
import { fetchTransfers, fetchVaults, createTransfer, syncBalances } from '../services/api';

function formatAmount(amountStr, assetId = '') {
  if (!amountStr || amountStr === '0') return '0.00';
  try {
    const raw = BigInt(amountStr);
    if (raw === 0n) return '0.00';
    const sym = (assetId || '').toUpperCase();
    if (sym.includes('ETH') || sym.includes('BNB') || sym.includes('POL') || sym.includes('MATIC')) {
      const whole = raw / 1000000000000000000n;
      const frac = (raw % 1000000000000000000n).toString().padStart(18, '0').slice(0, 4);
      return `${whole}.${frac}`;
    }
    if (sym.includes('BTC')) {
      const whole = raw / 100000000n;
      const frac = (raw % 100000000n).toString().padStart(8, '0').slice(0, 4);
      return `${whole}.${frac}`;
    }
    if (sym.includes('SOL')) {
      const whole = raw / 1000000000n;
      const frac = (raw % 1000000000n).toString().padStart(9, '0').slice(0, 4);
      return `${whole}.${frac}`;
    }
    if (sym.includes('TRX')) {
      const whole = raw / 1000000n;
      const frac = (raw % 1000000n).toString().padStart(6, '0').slice(0, 4);
      return `${whole}.${frac}`;
    }
    return amountStr;
  } catch {
    return amountStr;
  }
}

export function Transfers() {
  const [transfers, setTransfers] = useState([]);
  const [vaults, setVaults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [isSyncing, setIsSyncing] = useState(false);

  // Modal State
  const [showModal, setShowModal] = useState(false);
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
  const [copied, setCopied] = useState(false);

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

  const handleCopy = (text) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const loadData = async () => {
    try {
      setLoading(true);
      const [txList, vaultList] = await Promise.all([
        fetchTransfers(search, statusFilter),
        fetchVaults(),
      ]);
      setTransfers(Array.isArray(txList) ? txList : []);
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
    const timer = setInterval(() => {
      fetchTransfers(search, statusFilter)
        .then((res) => setTransfers(Array.isArray(res) ? res : []))
        .catch(() => {});
    }, 5000);
    return () => clearInterval(timer);
  }, [search, statusFilter]);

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
      setShowModal(false);
      setDestinationAddress('');
      setAmount('');
      setNote('');
      await loadData();
    } catch (err) {
      setSubmitError(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="p-8 space-y-6 max-w-7xl mx-auto select-none">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#E5E7EB]">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#0F1E36] flex items-center gap-2.5">
            <ArrowLeftRight className="w-6 h-6 text-blue-600" />
            <span>Transfers & Settlements</span>
          </h1>
          <p className="text-xs sm:text-sm text-[#64748B] mt-1">
            End-to-end transaction lifecycle with TAP dual-control evaluation and MPC threshold signing.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={async () => {
              try {
                setIsSyncing(true);
                await syncBalances();
                await loadData();
              } catch (e) {
                console.error('Manual sync failed:', e);
              } finally {
                setIsSyncing(false);
              }
            }}
            disabled={isSyncing}
            className="px-3 py-2 border border-[#CBD5E1] rounded-lg text-slate-700 hover:text-blue-600 hover:border-blue-300 transition-colors bg-white disabled:opacity-50 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            title="Scan Blockchain for deposits & latest balances"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin text-blue-600' : ''}`} />
            <span>{isSyncing ? 'Scanning On-Chain...' : 'Sync Balances'}</span>
          </button>
          <button
            onClick={loadData}
            disabled={loading}
            className="p-2 border border-[#CBD5E1] rounded-lg text-slate-600 hover:text-blue-600 hover:border-blue-300 transition-colors bg-white disabled:opacity-50 cursor-pointer"
            title="Refresh Transactions"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-blue-600' : ''}`} />
          </button>
          <button
            onClick={() => setShowModal(true)}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg shadow-sm shadow-blue-600/20 transition-all flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Initiate Transfer</span>
          </button>
        </div>
      </div>

      {/* Filter and Search Bar (Clean Light Line Styling) */}
      <div className="flex flex-col sm:flex-row gap-3 items-center justify-between bg-white p-3 rounded-xl border border-[#E5E7EB] shadow-xs">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search address, tx hash, asset..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg text-xs text-[#0F1E36] placeholder-slate-400 focus:outline-hidden focus:border-blue-600 focus:bg-white font-mono"
          />
        </div>

        <div className="flex items-center gap-1.5 w-full sm:w-auto overflow-x-auto">
          {['ALL', 'QUEUED', 'PENDING_APPROVAL', 'SIGNING', 'SUBMITTED', 'COMPLETED'].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1 rounded-lg text-xs font-semibold font-mono whitespace-nowrap transition-all cursor-pointer ${
                statusFilter === st
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Transfers Table */}
      <div className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#FAFAFA] border-b border-[#E5E7EB] text-[#64748B] uppercase text-[10px] tracking-wider font-semibold">
              <tr>
                <th className="py-3 px-6">Asset / Chain</th>
                <th className="py-3 px-6">Source Vault</th>
                <th className="py-3 px-6">Destination Address</th>
                <th className="py-3 px-6">Amount</th>
                <th className="py-3 px-6">Status</th>
                <th className="py-3 px-6">Blockchain Tx Hash</th>
                <th className="py-3 px-6">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9] text-[#0F1E36]">
              {loading && transfers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-[#64748B]">
                    <RefreshCw className="w-5 h-5 animate-spin mx-auto text-blue-600 mb-2" />
                    <span>Loading transfer ledger...</span>
                  </td>
                </tr>
              ) : transfers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-[#64748B]">
                    No transfers found matching current filter.
                  </td>
                </tr>
              ) : (
                transfers.map((tx) => (
                  <tr key={tx.id} className="hover:bg-[#F8FAFC] transition-colors">
                    {/* Asset */}
                    <td className="py-3.5 px-6 font-mono font-bold text-[#0F1E36]">
                      <div className="flex items-center gap-2">
                        <span className="w-6 h-6 rounded-md bg-blue-50 border border-blue-200 text-blue-600 flex items-center justify-center text-[10px] font-bold">
                          {tx.assetId.substring(0, 3)}
                        </span>
                        <span>{tx.assetId}</span>
                      </div>
                    </td>

                    {/* Source Vault */}
                    <td className="py-3.5 px-6 text-slate-700 font-medium">
                      {tx.vaultAccount?.name || 'Vault'}
                    </td>

                    {/* Destination Vault / Address */}
                    <td className="py-3.5 px-6">
                      {tx.destinationName ? (
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-1.5 font-semibold text-[#0F1E36]">
                            <Building2 className="w-3.5 h-3.5 text-blue-600" />
                            <span>{tx.destinationName}</span>
                            <span className="text-[10px] text-blue-700 bg-blue-50 border border-blue-200 px-1 rounded font-medium">Internal</span>
                          </div>
                          <div className="font-mono text-slate-500 text-[10px]">
                            {tx.destinationAddress && tx.destinationAddress.length > 18
                              ? `${tx.destinationAddress.substring(0, 8)}...${tx.destinationAddress.substring(tx.destinationAddress.length - 6)}`
                              : tx.destinationAddress}
                          </div>
                        </div>
                      ) : (
                        <span className="font-mono text-slate-600">
                          {tx.destinationAddress && tx.destinationAddress.length > 18
                            ? `${tx.destinationAddress.substring(0, 10)}...${tx.destinationAddress.substring(tx.destinationAddress.length - 8)}`
                            : tx.destinationAddress}
                        </span>
                      )}
                    </td>

                    {/* Amount */}
                    <td className="py-3.5 px-6 font-mono font-bold text-[#0F1E36]">
                      {formatAmount(tx.amount, tx.assetId)}{' '}
                      <span className="font-normal text-slate-400 text-[11px]">{tx.assetId}</span>
                    </td>

                    {/* Status */}
                    <td className="py-3.5 px-6">
                      <span
                        className={`px-2.5 py-0.5 rounded text-[10px] font-mono font-bold ${
                          tx.status === 'COMPLETED'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : tx.status === 'PENDING_APPROVAL'
                            ? 'bg-amber-50 text-amber-700 border border-amber-200'
                            : tx.status === 'SUBMITTED'
                            ? 'bg-cyan-50 text-cyan-700 border border-cyan-200'
                            : tx.status === 'SIGNING'
                            ? 'bg-purple-50 text-purple-700 border border-purple-200 animate-pulse'
                            : 'bg-blue-50 text-blue-700 border border-blue-200'
                        }`}
                      >
                        {tx.status}
                      </span>
                    </td>

                    {/* Tx Hash */}
                    <td className="py-3.5 px-6 font-mono text-slate-500">
                      {tx.txHash ? (
                        <div className="flex items-center gap-1.5 text-blue-600 hover:text-blue-800 cursor-pointer">
                          <span>{tx.txHash.substring(0, 12)}...</span>
                          <ExternalLink className="w-3 h-3" />
                        </div>
                      ) : (
                        <span className="text-slate-400">Pending Broadcast</span>
                      )}
                    </td>

                    {/* Timestamp */}
                    <td className="py-3.5 px-6 text-slate-400 text-[11px] font-mono">
                      {new Date(tx.createdAt).toLocaleTimeString()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Initiate Transfer */}
      {showModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#CBD5E1] rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl">
            <h3 className="text-base font-bold text-[#0F1E36] flex items-center gap-2">
              <Send className="w-5 h-5 text-blue-600" />
              <span>Initiate Custody Transfer</span>
            </h3>
            <p className="text-xs text-[#64748B]">
              Evaluated by TAP policy engine before cryptographic grant issuance and MPC signing.
            </p>

            {submitError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-700 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                <span>{submitError}</span>
              </div>
            )}

            <form onSubmit={handleInitiateTransfer} className="space-y-4 pt-1">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#0F1E36] mb-1.5">Source Vault</label>
                  <select
                    value={selectedVaultId}
                    onChange={(e) => setSelectedVaultId(e.target.value)}
                    className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg px-3 py-2 text-xs text-[#0F1E36] focus:outline-hidden focus:border-blue-600 font-mono"
                  >
                    {vaults.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#0F1E36] mb-1.5">Asset</label>
                  <select
                    value={selectedAsset}
                    onChange={(e) => setSelectedAsset(e.target.value)}
                    className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg px-3 py-2 text-xs text-[#0F1E36] focus:outline-hidden focus:border-blue-600 font-mono"
                  >
                    <option value="ETH">ETH (Ethereum)</option>
                    <option value="BTC">BTC (Bitcoin)</option>
                    <option value="SOL">SOL (Solana)</option>
                    <option value="TRX">TRX (TRON)</option>
                    <option value="USDT">USDT (ERC20)</option>
                    <option value="USDC">USDC (ERC20)</option>
                  </select>
                </div>
              </div>

              {/* Destination Mode Selector */}
              <div className="space-y-1.5 pt-1">
                <label className="block text-xs font-semibold text-[#0F1E36]">Destination Type</label>
                <div className="grid grid-cols-2 gap-2 p-1 bg-[#F1F5F9] rounded-lg border border-[#E2E8F0]">
                  <button
                    type="button"
                    onClick={() => setDestinationType('VAULT')}
                    className={`py-1.5 px-3 rounded-md text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      destinationType === 'VAULT'
                        ? 'bg-white text-[#0F1E36] shadow-xs border border-[#CBD5E1]'
                        : 'text-[#64748B] hover:text-[#0F1E36]'
                    }`}
                  >
                    <Building2 className="w-3.5 h-3.5 text-blue-600" />
                    <span>Internal Vault</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDestinationType('ADDRESS')}
                    className={`py-1.5 px-3 rounded-md text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      destinationType === 'ADDRESS'
                        ? 'bg-white text-[#0F1E36] shadow-xs border border-[#CBD5E1]'
                        : 'text-[#64748B] hover:text-[#0F1E36]'
                    }`}
                  >
                    <Wallet className="w-3.5 h-3.5 text-slate-600" />
                    <span>Wallet Address</span>
                  </button>
                </div>
              </div>

              {destinationType === 'VAULT' ? (
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[#0F1E36]">
                    Destination Vault <span className="text-blue-600 font-normal">(Internal Custody Transfer)</span>
                  </label>
                  {targetVaults.length === 0 ? (
                    <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-600 text-xs">
                      No other vaults available. Please switch to "Wallet Address" or create another vault.
                    </div>
                  ) : (
                    <>
                      <select
                        value={targetVaultId}
                        onChange={(e) => setTargetVaultId(e.target.value)}
                        className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg px-3 py-2 text-xs text-[#0F1E36] focus:outline-hidden focus:border-blue-600 font-mono"
                      >
                        {targetVaults.map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.name} ({v.vaultType || 'VAULT'})
                          </option>
                        ))}
                      </select>

                      {resolvedTargetAddress ? (
                        <div className="p-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg flex items-center justify-between gap-2">
                          <div className="space-y-0.5 overflow-hidden">
                            <div className="text-[10px] text-[#64748B] font-semibold flex items-center gap-1">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block" />
                              <span>Vault {targetVault?.name} • {selectedAsset} Deposit Address:</span>
                            </div>
                            <div className="font-mono text-[11px] text-[#0F1E36] font-semibold truncate">
                              {resolvedTargetAddress}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleCopy(resolvedTargetAddress)}
                            className="px-2 py-1 bg-white border border-[#CBD5E1] hover:bg-[#F1F5F9] text-[#0F1E36] text-[10px] font-semibold rounded shrink-0 transition-colors flex items-center gap-1 cursor-pointer"
                          >
                            {copied ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3 text-[#64748B]" />}
                            <span>{copied ? 'Copied' : 'Copy'}</span>
                          </button>
                        </div>
                      ) : (
                        <div className="p-2 bg-amber-50 border border-amber-200 rounded-lg text-amber-800 text-[11px] flex items-center gap-2">
                          <AlertCircle className="w-4 h-4 shrink-0 text-amber-600" />
                          <span>
                            Vault <strong>{targetVault?.name}</strong> has no active address for {selectedAsset}.
                          </span>
                        </div>
                      )}
                    </>
                  )}
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-semibold text-[#0F1E36] mb-1.5">
                    Destination Address
                  </label>
                  <input
                    type="text"
                    required={destinationType === 'ADDRESS'}
                    placeholder="0x... / tb1q... / Solana Base58 / TRON Base58"
                    value={destinationAddress}
                    onChange={(e) => setDestinationAddress(e.target.value)}
                    className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg px-3 py-2 text-xs text-[#0F1E36] focus:outline-hidden focus:border-blue-600 font-mono"
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#0F1E36] mb-1.5">
                    Transfer Amount
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 0.5 or 500000000000000000"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg px-3 py-2 text-xs text-[#0F1E36] focus:outline-hidden focus:border-blue-600 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#0F1E36] mb-1.5">
                    Network Priority
                  </label>
                  <select
                    value={feeLevel}
                    onChange={(e) => setFeeLevel(e.target.value)}
                    className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg px-3 py-2 text-xs text-[#0F1E36] focus:outline-hidden focus:border-blue-600 font-mono"
                  >
                    <option value="LOW">LOW (Standard)</option>
                    <option value="MEDIUM">MEDIUM (Fast)</option>
                    <option value="HIGH">HIGH (Priority Flash)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0F1E36] mb-1.5">Internal Note</label>
                <input
                  type="text"
                  placeholder="Audit reference, counterparty note..."
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg px-3 py-2 text-xs text-[#0F1E36] focus:outline-hidden focus:border-blue-600"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-[#E5E7EB]">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg shadow-sm transition-all cursor-pointer"
                >
                  {isSubmitting ? 'Evaluating Policy...' : 'Submit Transaction'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
