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
} from 'lucide-react';
import { fetchTransfers, fetchVaults, createTransfer } from '../services/api';

export function Transfers() {
  const [transfers, setTransfers] = useState([]);
  const [vaults, setVaults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Modal State
  const [showModal, setShowModal] = useState(false);
  const [selectedVaultId, setSelectedVaultId] = useState('');
  const [selectedAsset, setSelectedAsset] = useState('ETH');
  const [destinationAddress, setDestinationAddress] = useState('');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [feeLevel, setFeeLevel] = useState('MEDIUM');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);

  const loadData = async () => {
    try {
      setLoading(true);
      const [txList, vaultList] = await Promise.all([
        fetchTransfers(search, statusFilter),
        fetchVaults(),
      ]);
      setTransfers(txList);
      setVaults(vaultList);
      if (vaultList.length > 0 && !selectedVaultId) {
        setSelectedVaultId(vaultList[0].id);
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
      fetchTransfers(search, statusFilter).then(setTransfers).catch(() => {});
    }, 4000);
    return () => clearInterval(timer);
  }, [search, statusFilter]);

  const handleInitiateTransfer = async (e) => {
    e.preventDefault();
    setSubmitError(null);
    try {
      setIsSubmitting(true);
      await createTransfer({
        vaultAccountId: selectedVaultId,
        assetId: selectedAsset,
        destinationAddress,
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
    <div className="p-8 space-y-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Transfers & Settlements</h1>
          <p className="text-sm text-slate-400">
            End-to-end transaction lifecycle with TAP dual-control evaluation and MPC threshold signing.
          </p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium rounded-lg shadow-sm transition-colors flex items-center gap-2 self-start"
        >
          <Plus className="w-4 h-4" />
          <span>Initiate Transfer</span>
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row gap-4 items-center justify-between bg-[#121824] p-4 rounded-xl border border-[#222F47]">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search address, tx hash, asset..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-[#182133] border border-[#222F47] rounded-lg text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 font-mono"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto overflow-x-auto">
          {['ALL', 'QUEUED', 'PENDING_APPROVAL', 'SIGNING', 'SUBMITTED', 'COMPLETED'].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium font-mono whitespace-nowrap transition-colors ${
                statusFilter === st
                  ? 'bg-blue-600 text-white'
                  : 'bg-[#182133] text-slate-400 hover:text-white border border-[#222F47]'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Transfers Table */}
      <div className="bg-[#121824] border border-[#222F47] rounded-xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#182133] text-slate-400 uppercase text-[10px] tracking-wider font-semibold">
              <tr>
                <th className="py-3 px-5">Asset / Chain</th>
                <th className="py-3 px-5">Source Vault</th>
                <th className="py-3 px-5">Destination Address</th>
                <th className="py-3 px-5">Amount</th>
                <th className="py-3 px-5">Status</th>
                <th className="py-3 px-5">Blockchain Tx Hash</th>
                <th className="py-3 px-5">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#222F47] text-slate-200">
              {loading && transfers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500">
                    <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2" />
                    Fetching Transfer Records...
                  </td>
                </tr>
              ) : transfers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500">
                    No transactions matching criteria.
                  </td>
                </tr>
              ) : (
                transfers.map((tx) => (
                  <tr key={tx.id} className="hover:bg-[#182133]/60 transition-colors">
                    <td className="py-3.5 px-5 font-mono font-bold text-white flex items-center gap-2">
                      <span className="w-6 h-6 rounded-full bg-blue-500/20 text-blue-400 flex items-center justify-center text-[10px]">
                        {tx.assetId.substring(0, 3)}
                      </span>
                      <span>{tx.assetId}</span>
                    </td>
                    <td className="py-3.5 px-5 text-slate-300 font-medium">
                      {tx.vaultAccount?.name || 'Vault'}
                    </td>
                    <td className="py-3.5 px-5 font-mono text-slate-300">
                      {tx.destinationAddress.substring(0, 10)}...{tx.destinationAddress.substring(tx.destinationAddress.length - 8)}
                    </td>
                    <td className="py-3.5 px-5 font-mono font-bold text-white">
                      {tx.amount}
                    </td>
                    <td className="py-3.5 px-5">
                      <span
                        className={`px-2.5 py-1 rounded text-[10px] font-mono font-bold ${
                          tx.status === 'COMPLETED'
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                            : tx.status === 'PENDING_APPROVAL'
                            ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                            : tx.status === 'SUBMITTED'
                            ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                            : tx.status === 'SIGNING'
                            ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30 animate-pulse'
                            : 'bg-blue-500/20 text-blue-300 border border-blue-500/30'
                        }`}
                      >
                        {tx.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-5 font-mono text-slate-400">
                      {tx.txHash ? (
                        <div className="flex items-center gap-1.5 text-blue-400 hover:text-blue-300 cursor-pointer">
                          <span>{tx.txHash.substring(0, 12)}...</span>
                          <ExternalLink className="w-3 h-3" />
                        </div>
                      ) : (
                        <span className="text-slate-600">Pending Broadcast</span>
                      )}
                    </td>
                    <td className="py-3.5 px-5 text-slate-500 text-[11px] font-mono">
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
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#121824] border border-[#222F47] rounded-xl max-w-lg w-full p-6 space-y-4 shadow-xl">
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
              <Send className="w-5 h-5 text-blue-400" />
              <span>Initiate Custody Transfer</span>
            </h3>
            <p className="text-xs text-slate-400">
              Evaluated by TAP policy engine before cryptographic grant issuance and MPC signing.
            </p>

            {submitError && (
              <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-lg text-xs text-rose-300 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{submitError}</span>
              </div>
            )}

            <form onSubmit={handleInitiateTransfer} className="space-y-4 pt-2">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">Source Vault</label>
                  <select
                    value={selectedVaultId}
                    onChange={(e) => setSelectedVaultId(e.target.value)}
                    className="w-full bg-[#182133] border border-[#222F47] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500 font-mono"
                  >
                    {vaults.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">Asset</label>
                  <select
                    value={selectedAsset}
                    onChange={(e) => setSelectedAsset(e.target.value)}
                    className="w-full bg-[#182133] border border-[#222F47] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500 font-mono"
                  >
                    <option value="ETH">ETH (Ethereum)</option>
                    <option value="BTC">BTC (Bitcoin)</option>
                    <option value="SOL">SOL (Solana)</option>
                    <option value="USDT">USDT (ERC20)</option>
                    <option value="USDC">USDC (ERC20)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Destination Address</label>
                <input
                  type="text"
                  required
                  placeholder="0x... / tb1q... / Solana Base58"
                  value={destinationAddress}
                  onChange={(e) => setDestinationAddress(e.target.value)}
                  className="w-full bg-[#182133] border border-[#222F47] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500 font-mono"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">Transfer Amount</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 0.5 or 500000000000000000"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full bg-[#182133] border border-[#222F47] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">Network Priority</label>
                  <select
                    value={feeLevel}
                    onChange={(e) => setFeeLevel(e.target.value)}
                    className="w-full bg-[#182133] border border-[#222F47] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500 font-mono"
                  >
                    <option value="LOW">LOW (Slow, Cheap)</option>
                    <option value="MEDIUM">MEDIUM (Standard)</option>
                    <option value="HIGH">HIGH (Priority Flash)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Internal Note</label>
                <input
                  type="text"
                  placeholder="Audit reference, counterparty note..."
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="w-full bg-[#182133] border border-[#222F47] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 bg-[#182133] hover:bg-[#222F47] text-slate-300 text-xs font-medium rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium rounded-lg shadow-sm"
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

