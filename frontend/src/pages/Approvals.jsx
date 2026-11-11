import React, { useState, useEffect } from 'react';
import {
  ShieldAlert,
  CheckCircle,
  XCircle,
  AlertTriangle,
  UserCheck,
  RefreshCw,
  Coins,
} from 'lucide-react';
import { fetchApprovals, submitApprovalAction } from '../services/api';

export function Approvals() {
  const [approvals, setApprovals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionInProgress, setActionInProgress] = useState(null);

  const loadApprovals = async () => {
    try {
      setLoading(true);
      const res = await fetchApprovals();
      setApprovals(res);
    } catch (err) {
      console.error('Failed to load approvals:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadApprovals();
    const timer = setInterval(loadApprovals, 5000);
    return () => clearInterval(timer);
  }, []);

  const handleAction = async (txId, action) => {
    try {
      setActionInProgress(txId);
      await submitApprovalAction(txId, action, `Vote by console operator: ${action}`);
      await loadApprovals();
    } catch (err) {
      alert(`Approval error: ${err.message}`);
    } finally {
      setActionInProgress(null);
    }
  };

  return (
    <div className="p-8 space-y-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-3">
            <ShieldAlert className="w-7 h-7 text-amber-400" />
            <span>TAP Policy Dual-Control Approvals</span>
          </h1>
          <p className="text-sm text-slate-400">
            Transactions requiring multi-signatory authorization before cryptographic grant signing is unlocked.
          </p>
        </div>
        <div className="px-3.5 py-1.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-mono font-semibold self-start sm:self-auto">
          {approvals.length} PENDING AUTHORIZATION
        </div>
      </div>

      {loading && approvals.length === 0 ? (
        <div className="flex items-center justify-center py-20 text-slate-400">
          <RefreshCw className="w-6 h-6 animate-spin mr-2" />
          Loading Approval Inbox...
        </div>
      ) : approvals.length === 0 ? (
        <div className="bg-[#121824] border border-[#222F47] rounded-xl p-12 text-center space-y-3">
          <div className="w-12 h-12 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto">
            <CheckCircle className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-white">All Clear — No Pending Approvals</h3>
          <p className="text-xs text-slate-400 max-w-sm mx-auto">
            Transactions compliant with single-custody policies are automatically authorized and dispatched to the MPC cluster.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {approvals.map((tx) => {
            const currentVotes = tx.approvals?.length || 0;
            const requiredVotes = 2; // Institutional quorum
            const isProcessing = actionInProgress === tx.id;

            return (
              <div
                key={tx.id}
                className="bg-[#121824] border border-[#222F47] rounded-xl p-6 shadow-sm space-y-5"
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#222F47] pb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
                      <AlertTriangle className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-white text-base">
                          {tx.amount} {tx.assetId}
                        </span>
                        <span className="text-xs text-slate-400 font-mono">
                          from {tx.vaultAccount?.name || 'Treasury'}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 font-mono mt-0.5">Tx ID: {tx.id}</div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <div className="text-xs font-semibold text-slate-300">Quorum Progress</div>
                      <div className="text-xs font-mono text-amber-400">
                        {currentVotes} of {requiredVotes} Approvals
                      </div>
                    </div>
                    <div className="w-16 h-2 bg-[#182133] rounded-full overflow-hidden border border-[#222F47]">
                      <div
                        className="h-full bg-amber-400"
                        style={{ width: `${(currentVotes / requiredVotes) * 100}%` }}
                      ></div>
                    </div>
                  </div>
                </div>

                {/* Details Grid */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs font-mono bg-[#182133]/60 p-4 rounded-lg border border-[#222F47]">
                  <div>
                    <span className="text-slate-500 block mb-1">Destination</span>
                    <span className="text-slate-200 break-all">{tx.destinationAddress}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block mb-1">Policy Trigger Reason</span>
                    <span className="text-amber-300">
                      High-value threshold / strict destination allowlist
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block mb-1">Signing Digest (Pre-MPC)</span>
                    <span className="text-slate-400 break-all">{tx.signingDigest?.substring(0, 20)}...</span>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex justify-end gap-3 pt-1">
                  <button
                    onClick={() => handleAction(tx.id, 'REJECT')}
                    disabled={isProcessing}
                    className="px-4 py-2 bg-rose-600/10 hover:bg-rose-600/20 border border-rose-500/30 text-rose-300 text-xs font-semibold rounded-lg transition-colors flex items-center gap-1.5"
                  >
                    <XCircle className="w-4 h-4" />
                    <span>Reject</span>
                  </button>
                  <button
                    onClick={() => handleAction(tx.id, 'APPROVE')}
                    disabled={isProcessing}
                    className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-lg shadow-sm transition-colors flex items-center gap-1.5"
                  >
                    <UserCheck className="w-4 h-4" />
                    <span>{isProcessing ? 'Authorizing...' : 'Authorize & Sign Grant'}</span>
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

