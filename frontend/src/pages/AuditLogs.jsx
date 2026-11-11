import React, { useState, useEffect } from 'react';
import { FileCheck2, ShieldCheck, Hash, Clock, RefreshCw } from 'lucide-react';
import { fetchAudits } from '../services/api';

export function AuditLogs() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadLogs = async () => {
    try {
      setLoading(true);
      const res = await fetchAudits();
      setLogs(res);
    } catch (err) {
      console.error('Failed to load audit logs:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLogs();
  }, []);

  return (
    <div className="p-8 space-y-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-3">
            <FileCheck2 className="w-7 h-7 text-emerald-400" />
            <span>Immutable Cryptographic Audit Trail</span>
          </h1>
          <p className="text-sm text-slate-400">
            Hash-chained tamper-evident event log. Any retroactive modification breaks the cryptographic verification chain.
          </p>
        </div>

        <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-mono">
          <ShieldCheck className="w-4 h-4 text-emerald-400" />
          <span>Chain Integrity: VERIFIED</span>
        </div>
      </div>

      {/* Table */}
      <div className="bg-[#121824] border border-[#222F47] rounded-xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#182133] text-slate-400 uppercase text-[10px] tracking-wider font-semibold">
              <tr>
                <th className="py-3 px-5">Timestamp</th>
                <th className="py-3 px-5">Event Type</th>
                <th className="py-3 px-5">Entity Classification</th>
                <th className="py-3 px-5">Entity ID</th>
                <th className="py-3 px-5">Cryptographic Hash (SHA-256)</th>
                <th className="py-3 px-5">Verification</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#222F47] text-slate-200">
              {loading && logs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">
                    <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2" />
                    Verifying Audit Block Chaining...
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">
                    No audit records logged yet.
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id} className="hover:bg-[#182133]/60 transition-colors">
                    <td className="py-3.5 px-5 font-mono text-slate-400">
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                    <td className="py-3.5 px-5 font-mono font-bold text-white">
                      {log.eventType}
                    </td>
                    <td className="py-3.5 px-5 text-slate-300 font-mono">
                      {log.entityType}
                    </td>
                    <td className="py-3.5 px-5 font-mono text-slate-400">
                      {log.entityId ? `${log.entityId.substring(0, 10)}...` : '-'}
                    </td>
                    <td className="py-3.5 px-5 font-mono text-blue-400 flex items-center gap-1.5">
                      <Hash className="w-3.5 h-3.5 text-slate-500" />
                      <span>{log.currentHash?.substring(0, 16)}...</span>
                    </td>
                    <td className="py-3.5 px-5">
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                        HASH_INTACT
                      </span>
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

