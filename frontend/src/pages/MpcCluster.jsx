import React, { useState, useEffect } from 'react';
import {
  Cpu,
  Server,
  Key,
  ShieldCheck,
  CheckCircle2,
  RefreshCw,
  Play,
  Database,
  Lock,
} from 'lucide-react';
import { fetchMpcCluster, triggerDkg } from '../services/api';

export function MpcCluster() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [dkgCurve, setDkgCurve] = useState('SECP256K1');
  const [dkgInProgress, setDkgInProgress] = useState(false);
  const [dkgResult, setDkgResult] = useState(null);

  const loadCluster = async () => {
    try {
      setLoading(true);
      const res = await fetchMpcCluster();
      setData(res);
    } catch (err) {
      console.error('Failed to load MPC cluster:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCluster();
    const timer = setInterval(loadCluster, 5000);
    return () => clearInterval(timer);
  }, []);

  const handleRunDkg = async () => {
    try {
      setDkgInProgress(true);
      setDkgResult(null);
      const res = await triggerDkg(dkgCurve);
      setDkgResult(res);
      await loadCluster();
    } catch (err) {
      alert(`DKG error: ${err.message}`);
    } finally {
      setDkgInProgress(false);
    }
  };

  const { health, activeKeys } = data || {};

  return (
    <div className="p-8 space-y-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-3">
            <Cpu className="w-7 h-7 text-blue-400" />
            <span>MPCIUM Cluster & Cryptographic Key Management</span>
          </h1>
          <p className="text-sm text-slate-400">
            External threshold signing topology. Zero key shares are ever assembled in memory or stored in single databases.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <select
            value={dkgCurve}
            onChange={(e) => setDkgCurve(e.target.value)}
            className="bg-[#182133] border border-[#222F47] text-white text-xs rounded-lg px-3 py-2 font-mono"
          >
            <option value="SECP256K1">Curve SECP256K1 (EVM / BTC)</option>
            <option value="ED25519">Curve Ed25519 (Solana)</option>
          </select>
          <button
            onClick={handleRunDkg}
            disabled={dkgInProgress}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-lg shadow-sm flex items-center gap-2 transition-colors"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>{dkgInProgress ? 'Running DKG Round...' : 'Trigger DKG Round'}</span>
          </button>
        </div>
      </div>

      {/* DKG Result Banner */}
      {dkgResult && (
        <div className="p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-xl space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400">
            <CheckCircle2 className="w-4 h-4" />
            <span>Distributed Key Generation Complete</span>
          </div>
          <div className="text-xs font-mono text-slate-300 break-all">
            <span className="text-slate-500">Uncompressed Public Key: </span>
            {dkgResult.publicKey}
          </div>
          <div className="text-[11px] text-slate-400 font-mono">
            Key ID: {dkgResult.keyId} • Threshold: {dkgResult.threshold}-of-{dkgResult.totalShares}
          </div>
        </div>
      )}

      {/* Cluster Node Status Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {health?.nodes?.map((node, idx) => (
          <div
            key={node.id}
            className="bg-[#121824] border border-[#222F47] rounded-xl p-5 space-y-4 shadow-sm"
          >
            <div className="flex items-center justify-between border-b border-[#222F47] pb-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-lg bg-blue-600/10 border border-blue-500/20 text-blue-400">
                  <Server className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-xs text-white">{node.name}</h3>
                  <div className="text-[10px] text-slate-500 font-mono">Node ID: {node.id}</div>
                </div>
              </div>
              <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                {node.status}
              </span>
            </div>

            <div className="space-y-2 text-xs font-mono">
              <div className="flex justify-between text-slate-400">
                <span>Network Ping:</span>
                <span className="text-slate-200">{node.latencyMs} ms</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Storage Engine:</span>
                <span className="text-emerald-400 flex items-center gap-1">
                  <Database className="w-3 h-3" />
                  {node.badgerKv}
                </span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Shares Retained:</span>
                <span className="text-slate-200">1 of 3</span>
              </div>
            </div>

            <div className="pt-2 border-t border-[#222F47] text-[11px] text-slate-500 font-mono truncate">
              {node.url}
            </div>
          </div>
        ))}
      </div>

      {/* Quorum Specifications */}
      <div className="bg-[#121824] border border-[#222F47] rounded-xl p-6 space-y-4">
        <h2 className="text-base font-bold text-white flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-blue-400" />
          <span>Security Invariants & Threshold Architecture</span>
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs font-mono text-slate-300">
          <div className="p-4 bg-[#182133] border border-[#222F47] rounded-lg space-y-1">
            <div className="text-slate-500">Signing Threshold</div>
            <div className="text-sm font-bold text-white">{health?.threshold || '2-of-3'}</div>
            <div className="text-[11px] text-slate-400">Any 2 nodes can sign. 1 offline node does not disrupt custody.</div>
          </div>

          <div className="p-4 bg-[#182133] border border-[#222F47] rounded-lg space-y-1">
            <div className="text-slate-500">P2P Transport</div>
            <div className="text-sm font-bold text-white">{health?.p2pTransport || 'mTLS + Ephemeral NATS'}</div>
            <div className="text-[11px] text-slate-400">Zero round-trip communication leakage to public internet.</div>
          </div>

          <div className="p-4 bg-[#182133] border border-[#222F47] rounded-lg space-y-1">
            <div className="text-slate-500">Key Reconstruction</div>
            <div className="text-sm font-bold text-rose-400">NEVER RECONSTRUCTED</div>
            <div className="text-[11px] text-slate-400">Pure threshold MPC; private key exists only as distributed polynomials.</div>
          </div>
        </div>
      </div>

      {/* Active Public Key References Table */}
      <div className="bg-[#121824] border border-[#222F47] rounded-xl overflow-hidden shadow-sm">
        <div className="p-5 border-b border-[#222F47] flex items-center justify-between">
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Key className="w-4 h-4 text-blue-400" />
            <span>Active MPC Public Key References</span>
          </h2>
          <span className="text-xs text-slate-500 font-mono">{activeKeys?.length || 0} Registered Keys</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#182133] text-slate-400 uppercase text-[10px] tracking-wider font-semibold">
              <tr>
                <th className="py-3 px-5">Key Reference ID</th>
                <th className="py-3 px-5">Curve</th>
                <th className="py-3 px-5">Threshold</th>
                <th className="py-3 px-5">Public Key (Hex)</th>
                <th className="py-3 px-5">Cluster</th>
                <th className="py-3 px-5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#222F47] text-slate-200">
              {activeKeys?.map((k) => (
                <tr key={k.id} className="hover:bg-[#182133]/60 transition-colors">
                  <td className="py-3.5 px-5 font-mono text-slate-300">{k.id.substring(0, 12)}...</td>
                  <td className="py-3.5 px-5 font-mono font-bold text-blue-400">{k.curve}</td>
                  <td className="py-3.5 px-5 font-mono text-slate-200">{k.threshold}-of-{k.totalShares}</td>
                  <td className="py-3.5 px-5 font-mono text-slate-400">
                    {k.publicKey.substring(0, 16)}...{k.publicKey.substring(k.publicKey.length - 12)}
                  </td>
                  <td className="py-3.5 px-5 font-mono text-slate-400">{k.clusterId}</td>
                  <td className="py-3.5 px-5">
                    <span className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-emerald-500/20 text-emerald-300">
                      {k.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

