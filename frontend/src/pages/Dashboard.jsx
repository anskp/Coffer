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
} from 'lucide-react';
import { fetchDashboard } from '../services/api';

export function Dashboard({ onNavigate }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadData = async () => {
    try {
      setLoading(true);
      const res = await fetchDashboard();
      setData(res);
      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    const timer = setInterval(loadData, 5000);
    return () => clearInterval(timer);
  }, []);

  if (loading && !data) {
    return (
      <div className="flex items-center justify-center h-full text-slate-400">
        <RefreshCw className="w-6 h-6 animate-spin mr-2" />
        Loading Institutional Custody Metrics...
      </div>
    );
  }

  const { metrics, mpcCluster, recentTransactions } = data || {};

  return (
    <div className="p-8 space-y-8 max-w-7xl mx-auto">
      {/* Top Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Custody Command Center</h1>
          <p className="text-sm text-slate-400">
            Real-time oversight of institutional vaults, MPC cluster quorum, and transaction authorization.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => onNavigate('vaults')}
            className="px-4 py-2 bg-[#182133] hover:bg-[#222F47] border border-[#222F47] text-slate-200 text-sm font-medium rounded-lg transition-colors flex items-center gap-2"
          >
            <Vault className="w-4 h-4 text-blue-400" />
            <span>Manage Vaults</span>
          </button>
          <button
            onClick={() => onNavigate('transfers')}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium rounded-lg shadow-sm transition-colors flex items-center gap-2"
          >
            <ArrowUpRight className="w-4 h-4" />
            <span>Initiate Transfer</span>
          </button>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="p-5 bg-[#121824] border border-[#222F47] rounded-xl relative overflow-hidden">
          <div className="text-xs font-medium text-slate-400 uppercase tracking-wider">Assets Under Custody</div>
          <div className="text-2xl font-bold text-white mt-2 font-mono">
            ${(metrics?.aucUsd || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <div className="mt-2 text-xs text-emerald-400 flex items-center gap-1">
            <TrendingUp className="w-3.5 h-3.5" />
            <span>Multi-chain cryptographic isolation</span>
          </div>
        </div>

        <div className="p-5 bg-[#121824] border border-[#222F47] rounded-xl">
          <div className="text-xs font-medium text-slate-400 uppercase tracking-wider">24h Settlement Volume</div>
          <div className="text-2xl font-bold text-white mt-2 font-mono">
            ${(metrics?.volume24hUsd || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <div className="mt-2 text-xs text-slate-400 flex items-center gap-1">
            <Clock className="w-3.5 h-3.5 text-blue-400" />
            <span>Sub-second policy evaluation</span>
          </div>
        </div>

        <div className="p-5 bg-[#121824] border border-[#222F47] rounded-xl">
          <div className="text-xs font-medium text-slate-400 uppercase tracking-wider">Total Vaults</div>
          <div className="text-2xl font-bold text-white mt-2 font-mono">{metrics?.vaultCount || 0}</div>
          <div className="mt-2 text-xs text-slate-400">Cold Treasury & Hot Operations</div>
        </div>

        <div className="p-5 bg-[#121824] border border-[#222F47] rounded-xl">
          <div className="text-xs font-medium text-slate-400 uppercase tracking-wider">Pending TAP Approvals</div>
          <div className="text-2xl font-bold text-amber-400 mt-2 font-mono">{metrics?.pendingApprovalsCount || 0}</div>
          <div className="mt-2 text-xs text-amber-400 flex items-center gap-1">
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>Dual-control quorum required</span>
          </div>
        </div>
      </div>

      {/* MPC Cluster Quorum Section */}
      <div className="bg-[#121824] border border-[#222F47] rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-blue-600/10 border border-blue-500/20 text-blue-400">
              <Cpu className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white">External MPCIUM Cluster Quorum</h2>
              <p className="text-xs text-slate-400">
                2-of-3 Threshold Signing Scheme • Zero Key Reconstruction • Isolated Hardware Nodes
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-mono font-medium">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>{mpcCluster?.quorumStatus || 'QUORUM_HEALTHY'}</span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
          {mpcCluster?.nodes?.map((node) => (
            <div key={node.id} className="p-4 bg-[#182133] border border-[#222F47] rounded-lg space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-xs text-slate-200">{node.name}</span>
                <span className="px-2 py-0.5 text-[10px] rounded bg-emerald-500/20 text-emerald-300 font-mono">
                  {node.status}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs text-slate-400 font-mono">
                <span>Latency: {node.latencyMs}ms</span>
                <span>Storage: {node.badgerKv}</span>
              </div>
              <div className="text-[11px] text-slate-500 font-mono truncate">{node.url}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Recent Transactions Table */}
      <div className="bg-[#121824] border border-[#222F47] rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-white">Recent Custody Transactions</h2>
          <button
            onClick={() => onNavigate('transfers')}
            className="text-xs text-blue-400 hover:text-blue-300 font-medium"
          >
            View All Transfers &rarr;
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#182133] text-slate-400 uppercase text-[10px] tracking-wider font-semibold">
              <tr>
                <th className="py-3 px-4">Asset / Chain</th>
                <th className="py-3 px-4">Source Vault</th>
                <th className="py-3 px-4">Destination</th>
                <th className="py-3 px-4">Amount</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Hash / ID</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#222F47] text-slate-200">
              {recentTransactions?.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-slate-500">
                    No transactions recorded yet.
                  </td>
                </tr>
              ) : (
                recentTransactions?.map((tx) => (
                  <tr key={tx.id} className="hover:bg-[#182133]/60 transition-colors">
                    <td className="py-3 px-4 font-mono font-medium text-white flex items-center gap-2">
                      <span className="w-6 h-6 rounded-full bg-blue-500/20 text-blue-400 flex items-center justify-center text-[10px]">
                        {tx.assetId.substring(0, 3)}
                      </span>
                      <span>{tx.assetId}</span>
                    </td>
                    <td className="py-3 px-4 text-slate-300">{tx.vaultName}</td>
                    <td className="py-3 px-4 font-mono text-slate-400">
                      {tx.destinationAddress.substring(0, 8)}...{tx.destinationAddress.substring(tx.destinationAddress.length - 6)}
                    </td>
                    <td className="py-3 px-4 font-mono font-medium text-slate-100">{tx.amount}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-mono font-semibold ${
                          tx.status === 'COMPLETED'
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                            : tx.status === 'PENDING_APPROVAL'
                            ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                            : 'bg-blue-500/20 text-blue-300 border border-blue-500/30'
                        }`}
                      >
                        {tx.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-400">
                      {tx.txHash ? (
                        <span className="text-blue-400 cursor-pointer">{tx.txHash.substring(0, 10)}...</span>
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

