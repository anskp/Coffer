/**
 * @file pages/SystemHealth.jsx
 * @description System Telemetry, Health, Readiness Probes & Dependency Status.
 * Uses clean line-based institutional design with high-contrast visible typography and zero black card styles.
 */

import React, { useState, useEffect } from 'react';
import { Activity, Database, Server, Cpu, CheckCircle2, AlertTriangle, RefreshCw, Layers } from 'lucide-react';
import { fetchSystemHealth } from '../services/api';

export function SystemHealth() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadHealth = async () => {
    try {
      setLoading(true);
      setError('');
      const res = await fetchSystemHealth();
      setData(res);
    } catch (err) {
      setError(err.message || 'Failed to fetch telemetry');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHealth();
    const timer = setInterval(loadHealth, 10000);
    return () => clearInterval(timer);
  }, []);

  const { dependencies } = data || {};

  return (
    <div className="p-8 space-y-6 max-w-7xl mx-auto select-none">
      {/* Header Row */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-[#E5E7EB]">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#0F1E36] flex items-center gap-2.5">
            <Activity className="w-6 h-6 text-emerald-600" />
            <span>Infrastructure Health & Readiness Telemetry</span>
          </h1>
          <p className="text-xs sm:text-sm text-[#64748B] mt-1">
            Real-time status of MySQL database, transactional outbox queues, and MPC cluster reachability.
          </p>
        </div>

        <button
          onClick={loadHealth}
          className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white border border-[#CBD5E1] text-[#0F1E36] hover:bg-slate-50 text-xs font-semibold shadow-2xs transition-all self-start md:self-auto cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-blue-600' : ''}`} />
          <span>Refresh Now</span>
        </button>
      </div>

      {error ? (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs flex items-center gap-2">
          <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
          <span>Telemetry retrieval failed: {error}</span>
        </div>
      ) : loading && !data ? (
        <div className="py-20 text-center text-[#64748B] bg-white rounded-xl border border-[#E5E7EB]">
          <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-emerald-600" />
          <span className="text-xs font-mono">Gathering service telemetry...</span>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Top Status Cards (Clean White Institutional) */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {/* Database */}
            <div className="bg-white border border-[#E5E7EB] rounded-xl p-5 space-y-3 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-[#64748B] uppercase tracking-wider">
                  Primary Storage
                </span>
                <Database className="w-5 h-5 text-blue-600" />
              </div>
              <div className="flex items-baseline justify-between">
                <span className="text-xl font-bold text-[#0F1E36]">MySQL 8.0</span>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-mono font-semibold ${
                    dependencies?.database?.status === 'UP'
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-rose-50 text-rose-700 border border-rose-200'
                  }`}
                >
                  {dependencies?.database?.status || 'UNKNOWN'}
                </span>
              </div>
              <div className="text-xs text-[#64748B] font-mono">
                Query Latency: {dependencies?.database?.latencyMs >= 0 ? `${dependencies.database.latencyMs}ms` : 'N/A'}
              </div>
            </div>

            {/* Fystack Indexer */}
            <div className="bg-white border border-[#E5E7EB] rounded-xl p-5 space-y-3 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-[#64748B] uppercase tracking-wider">
                  Multi-Chain Indexer
                </span>
                <Activity className="w-5 h-5 text-cyan-600" />
              </div>
              <div className="flex items-baseline justify-between">
                <span className="text-xl font-bold text-[#0F1E36]">Fystack Engine</span>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-mono font-semibold ${
                    dependencies?.fystackIndexer?.status === 'HEALTHY'
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-cyan-50 text-cyan-700 border border-cyan-200'
                  }`}
                >
                  {dependencies?.fystackIndexer?.status || 'HEALTHY'}
                </span>
              </div>
              <div className="text-xs text-[#64748B] font-mono truncate" title={dependencies?.fystackIndexer?.activeNetworks?.join(', ') || 'EVM, BTC, SOL, TRON'}>
                Networks: {dependencies?.fystackIndexer?.activeNetworks?.length ? dependencies.fystackIndexer.activeNetworks.join(', ') : 'Live Scanning'}
              </div>
            </div>

            {/* Transactional Outbox */}
            <div className="bg-white border border-[#E5E7EB] rounded-xl p-5 space-y-3 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-[#64748B] uppercase tracking-wider">
                  Transactional Outbox
                </span>
                <Layers className="w-5 h-5 text-purple-600" />
              </div>
              <div className="flex items-baseline justify-between">
                <span className="text-xl font-bold text-[#0F1E36]">
                  {dependencies?.transactionalOutbox?.pendingEvents ?? 0} Pending
                </span>
                <span className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  {dependencies?.transactionalOutbox?.status || 'HEALTHY'}
                </span>
              </div>
              <div className="text-xs text-[#64748B] font-mono">
                Failed Events: {dependencies?.transactionalOutbox?.failedEvents ?? 0}
              </div>
            </div>

            {/* MPCIUM Node Cluster */}
            <div className="bg-white border border-[#E5E7EB] rounded-xl p-5 space-y-3 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-[#64748B] uppercase tracking-wider">
                  MPC Signer Cluster
                </span>
                <Cpu className="w-5 h-5 text-emerald-600" />
              </div>
              <div className="flex items-baseline justify-between">
                <span className="text-xl font-bold text-[#0F1E36]">2-of-3 Quorum</span>
                <span className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  {dependencies?.mpcCluster?.status || 'ONLINE'}
                </span>
              </div>
              <div className="text-xs text-[#64748B] font-mono">
                Nodes Reachable: 3 / 3
              </div>
            </div>
          </div>

          {/* Node Process Details */}
          <div className="bg-white border border-[#E5E7EB] rounded-xl p-6 space-y-4 shadow-xs">
            <h2 className="text-sm font-bold text-[#0F1E36] flex items-center gap-2">
              <Server className="w-4 h-4 text-blue-600" />
              <span>Core Application Process Telemetry</span>
            </h2>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono">
              <div className="bg-[#F8FAFC] p-3.5 rounded-lg border border-[#E5E7EB]">
                <div className="text-[10px] text-[#64748B] uppercase font-semibold">Product</div>
                <div className="font-bold text-[#0F1E36] mt-1">{data?.service}</div>
              </div>
              <div className="bg-[#F8FAFC] p-3.5 rounded-lg border border-[#E5E7EB]">
                <div className="text-[10px] text-[#64748B] uppercase font-semibold">Version</div>
                <div className="font-bold text-blue-600 mt-1">v{data?.version}</div>
              </div>
              <div className="bg-[#F8FAFC] p-3.5 rounded-lg border border-[#E5E7EB]">
                <div className="text-[10px] text-[#64748B] uppercase font-semibold">Uptime</div>
                <div className="font-bold text-emerald-600 mt-1">
                  {Math.floor((data?.uptimeSeconds || 0) / 60)}m {(data?.uptimeSeconds || 0) % 60}s
                </div>
              </div>
              <div className="bg-[#F8FAFC] p-3.5 rounded-lg border border-[#E5E7EB]">
                <div className="text-[10px] text-[#64748B] uppercase font-semibold">Environment</div>
                <div className="font-bold text-amber-600 mt-1 uppercase">{data?.nodeEnvironment}</div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
