/**
 * @file pages/AuditLogs.jsx
 * @description Immutable Hash-Chained Audit Trail, Search & Tamper Verification.
 * Uses clean line-based institutional design with high-contrast visible typography and zero black card styles.
 */

import React, { useState, useEffect } from 'react';
import {
  FileCheck2,
  ShieldCheck,
  Hash,
  Search,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  ExternalLink,
  Eye,
} from 'lucide-react';
import { fetchAuditLogs, verifyAuditChain } from '../services/api';

export function AuditLogs() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [chainStatus, setChainStatus] = useState(null);
  const [verifyingChain, setVerifyingChain] = useState(false);
  const [selectedLog, setSelectedLog] = useState(null);

  const loadLogs = async () => {
    try {
      setLoading(true);
      const params = { limit: 50 };
      if (search) params.search = search;
      const res = await fetchAuditLogs(params);
      setLogs(Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : []);
    } catch (err) {
      console.error('Failed to load audit logs:', err);
      setLogs([]);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyChain = async () => {
    try {
      setVerifyingChain(true);
      const report = await verifyAuditChain();
      setChainStatus(report);
    } catch (err) {
      console.error('Failed to verify chain:', err);
    } finally {
      setVerifyingChain(false);
    }
  };

  useEffect(() => {
    loadLogs();
  }, []);

  return (
    <div className="p-8 space-y-6 max-w-7xl mx-auto select-none">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#E5E7EB]">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#0F1E36] flex items-center gap-2.5">
            <FileCheck2 className="w-6 h-6 text-emerald-600" />
            <span>Immutable Cryptographic Audit Trail</span>
          </h1>
          <p className="text-xs sm:text-sm text-[#64748B] mt-1">
            SHA-256 hash-chained event ledger. Every state modification links to the previous block hash.
          </p>
        </div>

        <div className="flex items-center gap-3 self-start sm:self-auto">
          {chainStatus && (
            <div
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-mono border ${
                chainStatus.isTamperFree
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}
            >
              {chainStatus.isTamperFree ? (
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-rose-600" />
              )}
              <span>Chain Integrity: {chainStatus.status}</span>
            </div>
          )}

          <button
            onClick={handleVerifyChain}
            disabled={verifyingChain}
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white border border-[#CBD5E1] text-[#0F1E36] hover:bg-slate-50 text-xs font-semibold shadow-2xs transition-all cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${verifyingChain ? 'animate-spin text-blue-600' : ''}`} />
            <span>Verify Proof</span>
          </button>
        </div>
      </div>

      {/* Search Bar */}
      <div className="flex items-center justify-between gap-3 bg-white border border-[#E5E7EB] rounded-xl p-3 shadow-xs">
        <div className="relative w-full sm:w-96">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadLogs()}
            placeholder="Search by action, actor, resource ID..."
            className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg pl-9 pr-3 py-1.5 text-xs text-[#0F1E36] placeholder-slate-400 focus:outline-hidden focus:border-blue-600 focus:bg-white font-mono"
          />
        </div>

        <button
          onClick={loadLogs}
          className="p-2 rounded-lg bg-white border border-[#CBD5E1] text-slate-600 hover:text-blue-600 transition-colors cursor-pointer"
          title="Refresh Logs"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-blue-600' : ''}`} />
        </button>
      </div>

      {/* Audit Table */}
      <div className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#FAFAFA] border-b border-[#E5E7EB] text-[#64748B] uppercase text-[10px] tracking-wider font-semibold">
              <tr>
                <th className="py-3.5 px-6">Timestamp</th>
                <th className="py-3.5 px-6">Action</th>
                <th className="py-3.5 px-6">Actor</th>
                <th className="py-3.5 px-6">Target Resource</th>
                <th className="py-3.5 px-6">Block Hash (SHA-256)</th>
                <th className="py-3.5 px-6">Outcome</th>
                <th className="py-3.5 px-6 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9] text-[#0F1E36]">
              {loading && logs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-[#64748B]">
                    <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-emerald-600" />
                    <span>Verifying cryptographic event chain...</span>
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-[#64748B]">
                    No audit records logged yet.
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id} className="hover:bg-[#F8FAFC] transition-colors">
                    <td className="py-3.5 px-6 font-mono text-slate-500">
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                    <td className="py-3.5 px-6 font-mono font-bold text-[#0F1E36]">
                      {log.action}
                    </td>
                    <td className="py-3.5 px-6 font-mono text-slate-700">
                      <span className="text-[10px] text-[#64748B] mr-1.5 uppercase font-sans">
                        [{log.actorType}]
                      </span>
                      <span>{log.actorId ? `${log.actorId.substring(0, 12)}...` : 'system'}</span>
                    </td>
                    <td className="py-3.5 px-6 font-mono text-slate-600">
                      <span className="text-blue-600 font-semibold mr-1">{log.resourceType}:</span>
                      <span>{log.resourceId ? `${log.resourceId.substring(0, 10)}...` : '-'}</span>
                    </td>
                    <td className="py-3.5 px-6 font-mono text-blue-600 font-medium">
                      <div className="flex items-center gap-1.5">
                        <Hash className="w-3.5 h-3.5 text-slate-400" />
                        <span>{log.currentHash?.substring(0, 16)}...</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-6">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                          log.outcome === 'SUCCESS'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-rose-50 text-rose-700 border border-rose-200'
                        }`}
                      >
                        {log.outcome}
                      </span>
                    </td>
                    <td className="py-3.5 px-6 text-right">
                      <button
                        onClick={() => setSelectedLog(log)}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-slate-100 transition-colors cursor-pointer"
                        title="View Event Proof"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* EVENT PROOF & METADATA MODAL */}
      {selectedLog && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#CBD5E1] rounded-2xl p-6 w-full max-w-xl shadow-2xl space-y-4">
            <h2 className="text-base font-bold text-[#0F1E36] flex items-center gap-2">
              <FileCheck2 className="w-5 h-5 text-emerald-600" />
              <span>Audit Event Proof & Cryptographic Header</span>
            </h2>

            <div className="space-y-3 text-xs font-mono">
              <div className="bg-[#F8FAFC] p-3 rounded-lg border border-[#E5E7EB] space-y-2">
                <div>
                  <span className="text-[#64748B]">Event Action:</span>{' '}
                  <span className="text-[#0F1E36] font-bold">{selectedLog.action}</span>
                </div>
                <div>
                  <span className="text-[#64748B]">Correlation ID:</span>{' '}
                  <span className="text-blue-600">{selectedLog.correlationId || 'N/A'}</span>
                </div>
                <div>
                  <span className="text-[#64748B]">Timestamp:</span>{' '}
                  <span className="text-slate-700">{new Date(selectedLog.createdAt).toISOString()}</span>
                </div>
              </div>

              <div>
                <span className="text-[#64748B] text-[10px] uppercase font-semibold block mb-1">
                  SHA-256 Current Block Hash
                </span>
                <div className="p-2.5 bg-blue-50/60 rounded-lg border border-blue-200 text-blue-800 break-all select-all font-semibold">
                  {selectedLog.currentHash}
                </div>
              </div>

              <div>
                <span className="text-[#64748B] text-[10px] uppercase font-semibold block mb-1">
                  Previous Block Hash Link
                </span>
                <div className="p-2.5 bg-slate-50 rounded-lg border border-[#E5E7EB] text-slate-600 break-all select-all">
                  {selectedLog.previousHash || 'Genesis Block'}
                </div>
              </div>

              <div>
                <span className="text-[#64748B] text-[10px] uppercase font-semibold block mb-1">
                  Redacted Event Details Payload
                </span>
                <pre className="p-3 bg-slate-50 rounded-lg border border-[#E5E7EB] text-slate-800 overflow-x-auto max-h-48 text-[11px]">
                  {JSON.stringify(selectedLog.metadata || selectedLog.details || {}, null, 2)}
                </pre>
              </div>
            </div>

            <div className="flex justify-end pt-2 border-t border-[#E5E7EB]">
              <button
                onClick={() => setSelectedLog(null)}
                className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm transition-all cursor-pointer"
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
