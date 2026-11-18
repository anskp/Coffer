/**
 * @file pages/Dashboard.jsx
 * @description Institutional Custody Command Center.
 * Uses clean line-based institutional design with high-contrast visible typography and zero black card styles.
 */

import React, { useState, useEffect } from 'react';
import {
  TrendingUp,
  Vault,
  ShieldCheck,
  Cpu,
  ArrowUpRight,
  ArrowDownLeft,
  Clock,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Building2,
} from 'lucide-react';
import { fetchDashboard } from '../services/api';
import { dataCache } from '../services/dataCache';
import { Skeleton } from '../components/Skeleton';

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

export function Dashboard({ onNavigate }) {
  const cachedDashboard = dataCache.getDashboard();
  const [data, setData] = useState(() => cachedDashboard);
  const [loading, setLoading] = useState(() => !cachedDashboard);
  const [error, setError] = useState(null);

  const loadData = async (silent = false) => {
    try {
      if (!data && !silent) {
        setLoading(true);
      }
      const res = await fetchDashboard();
      setData(res);
      dataCache.setDashboard(res);
      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData(Boolean(cachedDashboard));
    const timer = setInterval(() => loadData(true), 8000);
    return () => clearInterval(timer);
  }, []);

  if (loading && !data) {
    return (
      <div className="p-8 space-y-6 max-w-7xl mx-auto">
        {/* Banner Skeleton */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-[#E5E7EB]">
          <div className="space-y-2">
            <Skeleton className="h-7 w-64" />
            <Skeleton className="h-4 w-96" />
          </div>
          <div className="flex items-center gap-3">
            <Skeleton className="h-9 w-32 rounded-lg" />
            <Skeleton className="h-9 w-36 rounded-lg" />
          </div>
        </div>

        {/* 4 Cards Skeleton */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="p-5 bg-white border border-[#E5E7EB] rounded-xl space-y-3">
              <Skeleton className="h-3.5 w-32" />
              <Skeleton className="h-7 w-24" />
              <Skeleton className="h-3 w-40" />
            </div>
          ))}
        </div>

        {/* Big Container Skeleton */}
        <div className="bg-white border border-[#E5E7EB] rounded-xl p-6 space-y-4">
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-32 w-full rounded-lg" />
        </div>
      </div>
    );
  }

  const { metrics, mpcCluster, recentTransactions } = data || {};

  return (
    <div className="p-8 space-y-6 max-w-7xl mx-auto">
      {/* Top Banner Row */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-[#E5E7EB]">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#0F1E36] flex items-center gap-2.5">
            <Building2 className="w-6 h-6 text-blue-600" />
            <span>Custody Command Center</span>
          </h1>
          <p className="text-xs sm:text-sm text-[#64748B] mt-1">
            Real-time oversight of institutional vaults, MPC cluster quorum, and transaction authorization.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => onNavigate('vaults')}
            className="px-3.5 py-2 bg-white hover:bg-slate-50 border border-[#CBD5E1] text-[#0F1E36] text-xs font-semibold rounded-lg shadow-2xs transition-all flex items-center gap-2 cursor-pointer"
          >
            <Vault className="w-4 h-4 text-blue-600" />
            <span>Manage Vaults</span>
          </button>
          <button
            onClick={() => onNavigate('transfers')}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg shadow-sm shadow-blue-600/20 transition-all flex items-center gap-2 cursor-pointer"
          >
            <ArrowUpRight className="w-4 h-4" />
            <span>Initiate Transfer</span>
          </button>
        </div>
      </div>

      {/* KPI Line Cards (White Institutional Styling) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 bg-white border border-[#E5E7EB] rounded-xl shadow-xs">
          <div className="text-[11px] font-semibold text-[#64748B] uppercase tracking-wider">
            Assets Under Custody
          </div>
          <div className="text-2xl font-bold text-[#0F1E36] mt-2 font-mono">
            ${(metrics?.aucUsd || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <div className="mt-2 text-xs text-emerald-600 flex items-center gap-1 font-medium">
            <TrendingUp className="w-3.5 h-3.5" />
            <span>Cryptographic multi-chain isolation</span>
          </div>
        </div>

        <div className="p-5 bg-white border border-[#E5E7EB] rounded-xl shadow-xs">
          <div className="text-[11px] font-semibold text-[#64748B] uppercase tracking-wider">
            24h Settlement Volume
          </div>
          <div className="text-2xl font-bold text-[#0F1E36] mt-2 font-mono">
            ${(metrics?.volume24hUsd || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <div className="mt-2 text-xs text-[#64748B] flex items-center gap-1">
            <Clock className="w-3.5 h-3.5 text-blue-600" />
            <span>Sub-second policy evaluation</span>
          </div>
        </div>

        <div className="p-5 bg-white border border-[#E5E7EB] rounded-xl shadow-xs">
          <div className="text-[11px] font-semibold text-[#64748B] uppercase tracking-wider">
            Total Vault Accounts
          </div>
          <div className="text-2xl font-bold text-[#0F1E36] mt-2 font-mono">{metrics?.vaultCount || 0}</div>
          <div className="mt-2 text-xs text-[#64748B]">Cold Reserve & Hot Operations</div>
        </div>

        <div className="p-5 bg-white border border-[#E5E7EB] rounded-xl shadow-xs">
          <div className="text-[11px] font-semibold text-[#64748B] uppercase tracking-wider">
            Pending TAP Approvals
          </div>
          <div className="text-2xl font-bold text-amber-600 mt-2 font-mono">{metrics?.pendingApprovalsCount || 0}</div>
          <div className="mt-2 text-xs text-amber-600 flex items-center gap-1 font-medium">
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>Dual-control quorum required</span>
          </div>
        </div>
      </div>

      {/* MPC Cluster Quorum Section */}
      <div className="bg-white border border-[#E5E7EB] rounded-xl p-6 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E5E7EB]">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-blue-50 border border-blue-200 text-blue-600">
              <Cpu className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#0F1E36]">External MPCIUM Cluster Quorum</h2>
              <p className="text-xs text-[#64748B]">
                2-of-3 Threshold Signing Scheme • Zero Key Reconstruction • Sovereign Nodes
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-mono font-medium self-start sm:self-auto">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            <span>{mpcCluster?.quorumStatus || 'QUORUM_HEALTHY'}</span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
          {mpcCluster?.nodes?.map((node) => (
            <div key={node.id} className="p-4 bg-[#F8FAFC] border border-[#E5E7EB] rounded-lg space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-xs text-[#0F1E36]">{node.name}</span>
                <span className="px-2 py-0.5 text-[10px] rounded bg-emerald-100 text-emerald-800 font-mono font-semibold">
                  {node.status}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs text-[#64748B] font-mono">
                <span>Latency: {node.latencyMs}ms</span>
                <span>Storage: {node.badgerKv}</span>
              </div>
              <div className="text-[11px] text-slate-400 font-mono truncate">{node.url}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Recent Transactions Table */}
      <div className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden shadow-xs">
        <div className="px-6 py-4 border-b border-[#E5E7EB] flex items-center justify-between bg-[#F8FAFC]">
          <h2 className="text-sm font-bold text-[#0F1E36]">Recent Custody Transactions</h2>
          <button
            onClick={() => onNavigate('transfers')}
            className="text-xs text-blue-600 hover:text-blue-800 font-semibold cursor-pointer"
          >
            View All Transfers &rarr;
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#FAFAFA] border-b border-[#E5E7EB] text-[#64748B] uppercase text-[10px] tracking-wider font-semibold">
              <tr>
                <th className="py-3 px-6">Asset / Chain</th>
                <th className="py-3 px-6">Source Vault</th>
                <th className="py-3 px-6">Destination</th>
                <th className="py-3 px-6">Amount</th>
                <th className="py-3 px-6">Status</th>
                <th className="py-3 px-6">Hash / ID</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9] text-[#0F1E36]">
              {recentTransactions?.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-[#64748B]">
                    No transactions recorded in this workspace yet.
                  </td>
                </tr>
              ) : (
                recentTransactions?.map((tx) => (
                  <tr key={tx.id} className="hover:bg-[#F8FAFC] transition-colors">
                    <td className="py-3 px-6 font-mono font-bold text-[#0F1E36] flex items-center gap-2">
                      <span className="w-6 h-6 rounded-md bg-blue-50 border border-blue-200 text-blue-600 flex items-center justify-center text-[10px] font-bold">
                        {tx.assetId.substring(0, 3)}
                      </span>
                      <span>{tx.assetId}</span>
                    </td>
                    <td className="py-3 px-6 text-slate-700">{tx.vaultName}</td>
                    <td className="py-3 px-6 font-mono text-slate-500">
                      {tx.destinationAddress && tx.destinationAddress.length > 14
                        ? `${tx.destinationAddress.substring(0, 8)}...${tx.destinationAddress.substring(tx.destinationAddress.length - 6)}`
                        : tx.destinationAddress}
                    </td>
                    <td className="py-3 px-6 font-mono font-bold text-[#0F1E36]">
                      {formatAmount(tx.amount, tx.assetId)}
                    </td>
                    <td className="py-3 px-6">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-mono font-semibold ${
                          tx.status === 'COMPLETED'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : tx.status === 'PENDING_APPROVAL'
                            ? 'bg-amber-50 text-amber-700 border border-amber-200'
                            : 'bg-blue-50 text-blue-700 border border-blue-200'
                        }`}
                      >
                        {tx.status}
                      </span>
                    </td>
                    <td className="py-3 px-6 font-mono text-slate-500">
                      {tx.txHash ? (
                        <span className="text-blue-600 hover:underline cursor-pointer">
                          {tx.txHash.substring(0, 10)}...
                        </span>
                      ) : (
                        tx.id.substring(0, 8)
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
