/**
 * @file pages/AssetsView.jsx
 * @description Institutional Vault Asset Holdings screen with real balances and zero mock data.
 * Displays strictly the cryptographic assets and tokens activated across the tenant's segregated vaults.
 */

import React, { useState, useEffect } from 'react';
import {
  Coins,
  Search,
  RefreshCw,
  Copy,
  Check,
  ExternalLink,
  ShieldCheck,
  ArrowUpRight,
  Wallet,
  Plus,
  Building2,
} from 'lucide-react';
import { fetchAssets, syncBalances } from '../services/api';

export function AssetsView({ onTransferClick, onNavigateToVaults }) {
  const [assets, setAssets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [search, setSearch] = useState('');
  const [copiedAddress, setCopiedAddress] = useState(null);

  const loadAssets = async () => {
    try {
      setLoading(true);
      const data = await fetchAssets();
      setAssets(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Failed to load assets:', err);
      setAssets([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAssets();
  }, []);

  const handleCopy = (address) => {
    if (!address) return;
    navigator.clipboard.writeText(address);
    setCopiedAddress(address);
    setTimeout(() => setCopiedAddress(null), 2000);
  };

  const filtered = assets.filter((a) => {
    const q = search.toLowerCase();
    return (
      a.assetId?.toLowerCase().includes(q) ||
      a.name?.toLowerCase().includes(q) ||
      a.chain?.toLowerCase().includes(q) ||
      a.vaultName?.toLowerCase().includes(q) ||
      a.address?.toLowerCase().includes(q)
    );
  });

  // Calculate aggregated AUC for active tenant's real assets
  const totalHoldingsUsd = assets.reduce((acc, a) => {
    const val = parseFloat((a.usdVal || '$0.00').replace(/[^0-9.-]+/g, '')) || 0;
    return acc + val;
  }, 0);

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-6 select-none">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#0F1E36] flex items-center gap-2.5">
            <Coins className="w-6 h-6 text-blue-600" />
            <span>Vault Asset Holdings</span>
          </h2>
          <p className="text-xs text-[#64748B] mt-1">
            Real cryptographic asset balances secured across your organization's segregated MPC vaults.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="relative w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search assets, vaults, or addresses..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 border border-[#CBD5E1] rounded-lg text-xs text-[#0F1E36] focus:outline-hidden focus:ring-2 focus:ring-blue-500 bg-white"
            />
          </div>

          <button
            onClick={async () => {
              try {
                setIsSyncing(true);
                await syncBalances();
                await loadAssets();
              } catch (e) {
                console.error('Manual sync failed:', e);
              } finally {
                setIsSyncing(false);
              }
            }}
            disabled={isSyncing}
            className="px-3 py-1.5 border border-[#CBD5E1] rounded-lg text-slate-700 hover:text-blue-600 hover:border-blue-300 transition-colors bg-white disabled:opacity-50 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            title="Scan Blockchain for deposits & latest balances"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin text-blue-600' : ''}`} />
            <span>{isSyncing ? 'Scanning...' : 'Sync Balances'}</span>
          </button>

          <button
            onClick={loadAssets}
            disabled={loading}
            className="p-1.5 border border-[#CBD5E1] rounded-lg text-slate-600 hover:text-blue-600 hover:border-blue-300 transition-colors bg-white disabled:opacity-50 cursor-pointer"
            title="Refresh Asset Balances"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-blue-600' : ''}`} />
          </button>
        </div>
      </div>

      {/* Summary KPI Strip when assets exist */}
      {!loading && assets.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white border border-[#E5E7EB] rounded-xl p-4 shadow-xs">
            <span className="text-[11px] font-semibold text-[#64748B] uppercase tracking-wider">
              Total Assets Held
            </span>
            <div className="text-xl font-bold text-[#0F1E36] mt-1">
              {new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(
                totalHoldingsUsd
              )}
            </div>
          </div>
          <div className="bg-white border border-[#E5E7EB] rounded-xl p-4 shadow-xs">
            <span className="text-[11px] font-semibold text-[#64748B] uppercase tracking-wider">
              Active Asset Wallets
            </span>
            <div className="text-xl font-bold text-[#0F1E36] mt-1">
              {assets.length} <span className="text-xs font-normal text-slate-400">wallets</span>
            </div>
          </div>
          <div className="bg-white border border-[#E5E7EB] rounded-xl p-4 shadow-xs">
            <span className="text-[11px] font-semibold text-[#64748B] uppercase tracking-wider">
              Cryptographic Engine
            </span>
            <div className="text-xs font-semibold text-emerald-600 flex items-center gap-1.5 mt-2">
              <ShieldCheck className="w-4 h-4" />
              <span>MPCIUM 2-of-3 Threshold Cluster</span>
            </div>
          </div>
        </div>
      )}

      {/* Loading State */}
      {loading && (
        <div className="border border-[#E5E7EB] rounded-xl p-16 text-center bg-white shadow-xs">
          <RefreshCw className="w-6 h-6 animate-spin mx-auto text-blue-600 mb-3" />
          <p className="text-xs text-[#64748B] font-mono">Querying tenant MPC vault balances...</p>
        </div>
      )}

      {/* Empty State (Zero Mock Data) */}
      {!loading && assets.length === 0 && (
        <div className="border border-dashed border-[#CBD5E1] rounded-2xl p-14 text-center bg-white shadow-xs">
          <div className="w-14 h-14 rounded-2xl bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600 mx-auto mb-4 shadow-inner">
            <Coins className="w-7 h-7" />
          </div>
          <h3 className="text-base font-bold text-[#0F1E36]">No Assets or Tokens Activated Yet</h3>
          <p className="text-xs text-[#64748B] max-w-md mx-auto mt-2 leading-relaxed">
            Your organization has not initialized any asset wallets yet. Create a Vault Account and add an
            asset wallet (ETH, BTC, SOL, USDT, etc.) to generate sovereign MPC deposit addresses and start holding digital assets.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <button
              onClick={onNavigateToVaults}
              className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shadow-md shadow-blue-600/20 transition-all cursor-pointer"
            >
              <Wallet className="w-4 h-4" />
              <span>Go to Vault Accounts</span>
            </button>
          </div>
        </div>
      )}

      {/* Assets Table (Real Assets Only) */}
      {!loading && assets.length > 0 && (
        <div className="border border-[#E5E7EB] rounded-xl overflow-hidden bg-white shadow-xs">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E5E7EB] bg-[#F8FAFC] text-[#64748B]">
                <th className="py-3 px-4 font-semibold text-[12px]">Asset</th>
                <th className="py-3 px-4 font-semibold text-[12px]">Vault Account</th>
                <th className="py-3 px-4 font-semibold text-[12px]">Network / Chain</th>
                <th className="py-3 px-4 font-semibold text-[12px]">Deposit Address</th>
                <th className="py-3 px-4 font-semibold text-[12px]">Total Balance</th>
                <th className="py-3 px-4 font-semibold text-[12px]">Available</th>
                <th className="py-3 px-4 font-semibold text-[12px]">USD Valuation</th>
                <th className="py-3 px-4 font-semibold text-[12px]">Status</th>
                <th className="py-3 px-4 text-right"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9] text-[#0F1E36]">
              {filtered.map((item) => (
                <tr key={item.id} className="hover:bg-[#F8FAFC] transition-colors">
                  {/* Asset */}
                  <td className="py-3.5 px-4 font-semibold text-[13px]">
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 font-bold text-[10px] flex items-center justify-center border border-blue-200 shrink-0">
                        {item.assetId?.slice(0, 3)}
                      </div>
                      <div>
                        <div className="font-bold text-[#0F1E36]">{item.assetId}</div>
                        <div className="text-[#94A3B8] font-normal text-[11px]">{item.name}</div>
                      </div>
                    </div>
                  </td>

                  {/* Vault Account */}
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5 text-slate-400" />
                      <span className="font-medium text-[#0F1E36]">{item.vaultName}</span>
                    </div>
                    <span className="text-[10px] text-slate-400 uppercase tracking-wider">
                      {item.vaultType}
                    </span>
                  </td>

                  {/* Network / Chain */}
                  <td className="py-3.5 px-4">
                    <span className="font-mono text-slate-700 bg-slate-100 px-2 py-0.5 rounded text-[11px]">
                      {item.chain}
                    </span>
                    <div className="text-[10px] text-slate-400 mt-0.5">{item.standard}</div>
                  </td>

                  {/* Deposit Address */}
                  <td className="py-3.5 px-4 font-mono text-[11px] text-slate-600">
                    <div className="flex items-center gap-1.5">
                      <span>
                        {item.address && item.address.length > 16
                          ? `${item.address.slice(0, 8)}...${item.address.slice(-6)}`
                          : item.address}
                      </span>
                      {item.address && (
                        <button
                          onClick={() => handleCopy(item.address)}
                          className="text-slate-400 hover:text-blue-600 transition-colors"
                          title="Copy Address"
                        >
                          {copiedAddress === item.address ? (
                            <Check className="w-3.5 h-3.5 text-emerald-500" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      )}
                    </div>
                  </td>

                  {/* Total Balance */}
                  <td className="py-3.5 px-4 font-mono font-bold text-[#0F1E36]">
                    {item.balance} <span className="font-normal text-slate-400">{item.assetId}</span>
                  </td>

                  {/* Available Balance */}
                  <td className="py-3.5 px-4 font-mono text-slate-700">
                    {item.availableBalance}{' '}
                    <span className="font-normal text-slate-400">{item.assetId}</span>
                  </td>

                  {/* USD Valuation */}
                  <td className="py-3.5 px-4 font-semibold text-slate-900">{item.usdVal}</td>

                  {/* Status */}
                  <td className="py-3.5 px-4">
                    <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-600 font-semibold text-[11px] border border-emerald-200">
                      {item.status}
                    </span>
                  </td>

                  {/* Actions */}
                  <td className="py-3.5 px-4 text-right">
                    <button
                      onClick={() => onTransferClick && onTransferClick(item)}
                      className="inline-flex items-center gap-1 px-3 py-1 text-xs font-semibold text-blue-600 hover:text-white hover:bg-blue-600 border border-blue-200 hover:border-blue-600 rounded-lg transition-all"
                    >
                      <ArrowUpRight className="w-3.5 h-3.5" />
                      <span>Transfer</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
