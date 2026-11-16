/**
 * @file pages/Approvals.jsx
 * @description TAP Policy Dual-Control Approvals Screen.
 * Uses clean line-based institutional design with high-contrast visible typography and zero black card styles.
 */

import React, { useState, useEffect } from 'react';
import {
  ShieldAlert,
  CheckCircle,
  XCircle,
  AlertTriangle,
  UserCheck,
  RefreshCw,
  Coins,
  FileCheck,
  Hash,
} from 'lucide-react';
import {
  fetchApprovals,
  fetchPendingApprovals,
  submitApprovalDecision,
  submitApprovalAction,
} from '../services/api';

export function Approvals() {
  const [approvals, setApprovals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionInProgress, setActionInProgress] = useState(null);

  const loadApprovals = async () => {
    try {
      setLoading(true);
      try {
        const pending = await fetchPendingApprovals();
        if (Array.isArray(pending) && pending.length > 0) {
          setApprovals(pending);
          return;
        }
      } catch {
        // Fall back to console approvals
      }

      const res = await fetchApprovals();
      setApprovals(Array.isArray(res) ? res : []);
    } catch (err) {
      console.error('Failed to load approvals:', err);
      setApprovals([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadApprovals();
    const timer = setInterval(loadApprovals, 5000);
    return () => clearInterval(timer);
  }, []);

  const handleAction = async (item, decision) => {
    try {
      setActionInProgress(item.id);
      if (item.intentHash || item.requiredQuorum) {
        await submitApprovalDecision(
          item.id,
          decision === 'APPROVE' ? 'APPROVED' : 'REJECTED',
          'Voted via Institutional Console'
        );
      } else {
        await submitApprovalAction(item.id, decision, 'Voted via Institutional Console');
      }
      await loadApprovals();
    } catch (err) {
      alert(`Approval error: ${err.message}`);
    } finally {
      setActionInProgress(null);
    }
  };

  return (
    <div className="p-8 space-y-6 max-w-7xl mx-auto select-none">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#E5E7EB]">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#0F1E36] flex items-center gap-2.5">
            <ShieldAlert className="w-6 h-6 text-amber-500" />
            <span>TAP Policy Dual-Control Approvals</span>
          </h1>
          <p className="text-xs sm:text-sm text-[#64748B] mt-1">
            Transactions requiring multi-signatory authorization before cryptographic grant signing is unlocked.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={loadApprovals}
            disabled={loading}
            className="p-2 border border-[#CBD5E1] rounded-lg text-slate-600 hover:text-blue-600 hover:border-blue-300 transition-colors bg-white disabled:opacity-50"
            title="Refresh Approvals"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-blue-600' : ''}`} />
          </button>
          <div className="px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs font-mono font-semibold">
            {approvals.length} PENDING AUTHORIZATION
          </div>
        </div>
      </div>

      {/* Loading */}
      {loading && approvals.length === 0 ? (
        <div className="flex items-center justify-center py-20 text-[#64748B] bg-white rounded-xl border border-[#E5E7EB]">
          <RefreshCw className="w-5 h-5 animate-spin mr-2.5 text-blue-600" />
          <span className="text-xs font-mono">Loading Approval Inbox...</span>
        </div>
      ) : approvals.length === 0 ? (
        /* Empty State with Light Border */
        <div className="bg-white border border-dashed border-[#CBD5E1] rounded-2xl p-14 text-center space-y-3 shadow-xs">
          <div className="w-12 h-12 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto shadow-inner">
            <CheckCircle className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-[#0F1E36]">All Clear — No Pending Approvals</h3>
          <p className="text-xs text-[#64748B] max-w-md mx-auto leading-relaxed">
            Transactions compliant with single-custody policies are automatically authorized and dispatched to the MPC cluster.
          </p>
        </div>
      ) : (
        /* Clean Line-Based Approvals List */
        <div className="space-y-4">
          {approvals.map((item) => {
            const isRequest = Boolean(item.intentHash || item.requiredQuorum);
            const intent = isRequest ? item.intent : item;
            const currentVotes = isRequest ? item.decisions?.length || 0 : item.approvals?.length || 0;
            const requiredVotes = isRequest ? item.requiredQuorum || 2 : 2;
            const isProcessing = actionInProgress === item.id;

            return (
              <div
                key={item.id}
                className="bg-white border border-[#E5E7EB] rounded-xl p-6 shadow-xs space-y-4"
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-[#E5E7EB]">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600 shrink-0">
                      <AlertTriangle className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-[#0F1E36] text-base">
                          {intent?.amount ? (Number(intent.amount) / 1e18).toFixed(4) : '0.00'}{' '}
                          {intent?.assetId || 'ETH'}
                        </span>
                        <span className="text-xs text-[#64748B] font-mono">
                          from {intent?.vaultAccount?.name || 'Treasury'}
                        </span>
                        {intent?.chainKey && (
                          <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-blue-50 text-blue-700 border border-blue-200">
                            {intent.chainKey}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-[#64748B] font-mono mt-0.5">
                        {isRequest ? `Approval Request: ${item.id}` : `Transaction ID: ${item.id}`}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 self-start md:self-auto">
                    <div className="text-right">
                      <div className="text-xs font-semibold text-[#0F1E36]">Quorum Progress</div>
                      <div className="text-xs font-mono text-amber-700 font-semibold">
                        {currentVotes} of {requiredVotes} Approvals
                      </div>
                    </div>
                    <div className="w-20 h-2.5 bg-slate-100 rounded-full overflow-hidden border border-[#CBD5E1]">
                      <div
                        className="h-full bg-amber-500 rounded-full transition-all"
                        style={{ width: `${Math.min(100, (currentVotes / requiredVotes) * 100)}%` }}
                      ></div>
                    </div>
                  </div>
                </div>

                {/* Details Grid */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs font-mono bg-[#F8FAFC] p-4 rounded-lg border border-[#E5E7EB]">
                  <div>
                    <span className="text-[#64748B] block mb-1 font-sans font-medium">Destination</span>
                    <span className="text-[#0F1E36] break-all">{intent?.destinationAddress || '—'}</span>
                  </div>
                  <div>
                    <span className="text-[#64748B] block mb-1 font-sans font-medium">Policy Scope & Binding</span>
                    <span className="text-amber-800 font-semibold">
                      {isRequest
                        ? `Intent Hash: ${item.intentHash?.substring(0, 16)}...`
                        : 'High-value threshold / strict destination allowlist'}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#64748B] block mb-1 font-sans font-medium">Amount (Base Units)</span>
                    <span className="text-slate-600 break-all">{intent?.amount || '0'}</span>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex justify-end gap-3 pt-2">
                  <button
                    disabled={isProcessing}
                    onClick={() => handleAction(item, 'REJECT')}
                    className="px-4 py-2 bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-semibold rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <XCircle className="w-4 h-4" />
                    <span>Reject</span>
                  </button>
                  <button
                    disabled={isProcessing}
                    onClick={() => handleAction(item, 'APPROVE')}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg shadow-sm shadow-emerald-600/20 transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle className="w-4 h-4" />
                    <span>{isProcessing ? 'Recording Vote...' : 'Approve & Sign'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
