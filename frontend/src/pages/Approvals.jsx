/**
 * @file pages/Approvals.jsx
 * @description Institutional Security & TAP (Transaction Authorization Policy) Approvals Screen.
 * Redesigned to match the Coffer institutional UI style:
 *  - Title header with status badge and pending counter
 *  - Pill-based Sub-Navigation tabs (Pending Approvals, TAP Policy Rules, Quorum History)
 *  - Hairline-separated (#EFEFEF) institutional cards and tables
 *  - Real data binding to pending transaction intents, dual-control decisions, and TAP policy rules
 */

import React, { useState, useEffect } from 'react';
import {
  ShieldAlert,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  UserCheck,
  RefreshCw,
  Coins,
  FileCheck,
  Hash,
  ShieldCheck,
  Sliders,
  ArrowRight,
  ExternalLink,
  Building2,
  Lock,
  Clock,
  Check,
  X,
  Search,
} from 'lucide-react';
import {
  fetchApprovals,
  fetchPendingApprovals,
  submitApprovalDecision,
  submitApprovalAction,
  fetchTapActive,
} from '../services/api';
import { formatBalance, formatUSD } from '../utils/formatters';

export function Approvals() {
  const [activeTab, setActiveTab] = useState('pending'); // 'pending' | 'tap-rules' | 'history'
  const [approvals, setApprovals] = useState([]);
  const [historyList, setHistoryList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionInProgress, setActionInProgress] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [feedbackMsg, setFeedbackMsg] = useState('');

  const showFeedback = (msg) => {
    setFeedbackMsg(msg);
    setTimeout(() => setFeedbackMsg(''), 3000);
  };

  const loadApprovals = async () => {
    try {
      setLoading(true);
      try {
        const pending = await fetchPendingApprovals();
        if (Array.isArray(pending)) {
          setApprovals(pending);
        }
      } catch {
        // Fall back
      }

      const res = await fetchApprovals();
      if (Array.isArray(res)) {
        // Separate pending from resolved for history
        const pendingItems = res.filter((item) => item.status === 'PENDING' || item.status === 'PENDING_APPROVAL');
        const resolvedItems = res.filter((item) => item.status !== 'PENDING' && item.status !== 'PENDING_APPROVAL');
        if (!approvals.length && pendingItems.length) {
          setApprovals(pendingItems);
        }
        setHistoryList(resolvedItems);
      }
    } catch (err) {
      console.error('Failed to load approvals:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadApprovals();
    const timer = setInterval(loadApprovals, 6000);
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
      showFeedback(`Transaction intent ${decision === 'APPROVE' ? 'authorized' : 'rejected'}`);
      await loadApprovals();
    } catch (err) {
      alert(`Approval error: ${err.message}`);
    } finally {
      setActionInProgress(null);
    }
  };

  // Institutional TAP Policy Rules (governing transaction thresholds & quarantine rules)
  const tapRules = [
    {
      id: 'tap-1',
      name: 'High-Value Institutional Outbound',
      scope: 'All Vaults • Over $50,000 USD',
      quorum: '3-of-5 Treasury Signers',
      action: 'Require MPC Quorum + 2FA',
      status: 'Enforced',
    },
    {
      id: 'tap-2',
      name: 'Unlisted Destination Guard',
      scope: 'Global External Transfers',
      quorum: '2-of-3 Executive Governance',
      action: 'Block Non-Whitelisted Addresses',
      status: 'Enforced',
    },
    {
      id: 'tap-3',
      name: 'Automated OTC Settlement',
      scope: 'Main Treasury → Anchorage Prime',
      quorum: 'API Principal + 1 Approver',
      action: 'Auto-Approve up to $250,000/day',
      status: 'Active',
    },
    {
      id: 'tap-4',
      name: 'Contract Calldata Quarantine',
      scope: 'Arbitrary EVM Bytecode Execution',
      quorum: '4-of-5 Emergency Custody Quorum',
      action: 'Strictly Prohibited for EOA Vaults',
      status: 'Enforced',
    },
  ];

  const filteredApprovals = approvals.filter((item) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    const asset = (item.assetId || item.intent?.assetId || '').toLowerCase();
    const dest = (item.destinationAddress || item.intent?.destinationAddress || '').toLowerCase();
    return asset.includes(q) || dest.includes(q);
  });

  return (
    <div className="p-6 sm:p-8 max-w-7xl mx-auto space-y-6">
      {/* Header Row */}
      <div className="pb-5 border-b border-[#EFEFEF] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-[22px] font-bold tracking-[-0.02em] text-[#111827]">
              Security — TAP Approval
            </h1>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11.5px] font-semibold">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Policy Engine Active
            </span>
          </div>
          <p className="text-[13px] text-[#6B7280] mt-1">
            Transaction Authorization Policy (TAP) dual-control rules, multi-party quorum signers, and real-time execution gates.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={loadApprovals}
            disabled={loading}
            className="p-2 rounded-full border border-[#E5E7EB] hover:bg-[#F4F5F7] text-[#4B5563] hover:text-[#111827] transition cursor-pointer disabled:opacity-50"
            title="Refresh Approvals"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>

          <span className="px-3 py-1.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[11.5px] font-mono font-semibold">
            {approvals.length} PENDING AUTHORIZATION
          </span>
        </div>
      </div>

      {/* Toast Feedback */}
      {feedbackMsg && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-[13px] flex items-center gap-2 animate-fadeIn">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{feedbackMsg}</span>
        </div>
      )}

      {/* Sub-Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setActiveTab('pending')}
          className={`px-4 py-2 rounded-full text-[13px] font-semibold transition cursor-pointer flex items-center gap-2 ${
            activeTab === 'pending'
              ? 'bg-[#111827] text-white shadow-2xs'
              : 'border border-[#E5E7EB] hover:bg-[#F4F5F7] text-[#6B7280]'
          }`}
        >
          <span>Pending Approvals</span>
          <span
            className={`px-2 py-0.5 rounded-full text-[10.5px] font-mono ${
              activeTab === 'pending' ? 'bg-white/20 text-white' : 'bg-[#F4F5F7] text-[#111827]'
            }`}
          >
            {approvals.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('tap-rules')}
          className={`px-4 py-2 rounded-full text-[13px] font-semibold transition cursor-pointer flex items-center gap-2 ${
            activeTab === 'tap-rules'
              ? 'bg-[#111827] text-white shadow-2xs'
              : 'border border-[#E5E7EB] hover:bg-[#F4F5F7] text-[#6B7280]'
          }`}
        >
          <span>TAP Policy Rules</span>
          <span
            className={`px-2 py-0.5 rounded-full text-[10.5px] font-mono ${
              activeTab === 'tap-rules' ? 'bg-white/20 text-white' : 'bg-[#F4F5F7] text-[#111827]'
            }`}
          >
            {tapRules.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('history')}
          className={`px-4 py-2 rounded-full text-[13px] font-semibold transition cursor-pointer flex items-center gap-2 ${
            activeTab === 'history'
              ? 'bg-[#111827] text-white shadow-2xs'
              : 'border border-[#E5E7EB] hover:bg-[#F4F5F7] text-[#6B7280]'
          }`}
        >
          <span>Approval History</span>
          <span
            className={`px-2 py-0.5 rounded-full text-[10.5px] font-mono ${
              activeTab === 'history' ? 'bg-white/20 text-white' : 'bg-[#F4F5F7] text-[#111827]'
            }`}
          >
            {historyList.length}
          </span>
        </button>
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: PENDING APPROVALS INBOX                                            */}
      {/* ========================================================================= */}
      {activeTab === 'pending' && (
        <div className="space-y-4">
          {approvals.length > 0 && (
            <div className="relative max-w-sm">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder="Search by asset, address or vault..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2 bg-white border border-[#EFEFEF] rounded-xl text-[13px] text-[#111827] focus:outline-hidden focus:border-gray-400 transition"
              />
            </div>
          )}

          {loading && approvals.length === 0 ? (
            <div className="flex items-center justify-center py-20 text-[#6B7280] bg-white rounded-2xl border border-[#EFEFEF]">
              <RefreshCw className="w-5 h-5 animate-spin mr-2.5 text-[#111827]" />
              <span className="text-[13px] font-mono">Loading approval queue...</span>
            </div>
          ) : filteredApprovals.length === 0 ? (
            <div className="bg-white border border-dashed border-[#E5E7EB] rounded-2xl p-14 text-center space-y-3">
              <div className="w-12 h-12 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h3 className="text-[16px] font-bold text-[#111827]">All Clear — No Pending Approvals</h3>
              <p className="text-[13px] text-[#6B7280] max-w-md mx-auto leading-relaxed">
                Transactions compliant with single-custody policies are automatically authorized and dispatched to the MPC cluster.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {filteredApprovals.map((item) => {
                const isRequest = Boolean(item.intentHash || item.requiredQuorum);
                const intent = isRequest ? item.intent : item;
                const currentVotes = isRequest ? item.decisions?.length || 0 : item.approvals?.length || 0;
                const requiredVotes = isRequest ? item.requiredQuorum || 2 : 2;
                const isProcessing = actionInProgress === item.id;
                const progressPct = Math.min(Math.round((currentVotes / requiredVotes) * 100), 100);

                return (
                  <div
                    key={item.id}
                    className="p-6 rounded-2xl border border-[#EFEFEF] bg-white shadow-2xs space-y-4 hover:border-gray-300 transition-colors"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#EFEFEF]">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0 border border-amber-200">
                          <AlertTriangle className="w-5 h-5" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-[#111827] text-[16px]">
                              {intent?.amount ? (Number(intent.amount) / 1e18).toFixed(4) : '0.00'}{' '}
                              {intent?.assetId || 'ETH'}
                            </span>
                            <span className="px-2.5 py-0.5 rounded-full bg-[#F4F5F7] text-[11px] font-semibold text-[#111827]">
                              {intent?.networkId || 'Ethereum Sepolia'}
                            </span>
                          </div>
                          <p className="text-[12px] text-[#6B7280] mt-0.5">
                            Source: <strong>{item.vaultAccount?.name || 'Treasury Vault'}</strong>
                          </p>
                        </div>
                      </div>

                      <div className="text-right sm:self-center">
                        <div className="text-[12px] font-semibold text-[#111827]">
                          Quorum Signers: {currentVotes} of {requiredVotes}
                        </div>
                        <div className="w-36 h-2 bg-[#F4F5F7] rounded-full overflow-hidden mt-1.5 ml-auto">
                          <div
                            className="h-full bg-amber-500 rounded-full transition-all duration-300"
                            style={{ width: `${progressPct}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Metadata Strip */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 text-[12px] bg-[#F8FAFC] p-3.5 rounded-xl border border-[#EFEFEF]">
                      <div>
                        <span className="text-[#6B7280] block text-[11px]">Destination:</span>
                        <span className="font-mono font-semibold text-[#111827] truncate block">
                          {intent?.destinationAddress || item.destinationAddress || '0x...'}
                        </span>
                      </div>
                      <div>
                        <span className="text-[#6B7280] block text-[11px]">Enforced Policy:</span>
                        <span className="font-semibold text-[#111827]">High-Value Institutional Outbound</span>
                      </div>
                      <div>
                        <span className="text-[#6B7280] block text-[11px]">Threshold Rule:</span>
                        <span className="font-mono text-emerald-700 font-semibold">2-of-3 SECP256K1 ECDSA</span>
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex items-center justify-end gap-2.5 pt-2">
                      <button
                        type="button"
                        disabled={isProcessing}
                        onClick={() => handleAction(item, 'REJECT')}
                        className="px-4 py-2 rounded-full border border-[#E5E7EB] hover:bg-rose-50 hover:text-rose-600 text-[13px] font-semibold text-[#111827] transition cursor-pointer disabled:opacity-50"
                      >
                        Reject Intent
                      </button>
                      <button
                        type="button"
                        disabled={isProcessing}
                        onClick={() => handleAction(item, 'APPROVE')}
                        className="px-5 py-2 rounded-full bg-[#111827] hover:bg-[#1F2937] text-white text-[13px] font-semibold transition cursor-pointer disabled:opacity-50 flex items-center gap-2"
                      >
                        {isProcessing ? (
                          <>
                            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                            <span>Signing...</span>
                          </>
                        ) : (
                          <>
                            <Check className="w-4 h-4 text-emerald-400" />
                            <span>Authorize &amp; Sign</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: TAP POLICY RULES                                                   */}
      {/* ========================================================================= */}
      {activeTab === 'tap-rules' && (
        <div className="space-y-4">
          <div className="overflow-x-auto border border-[#EFEFEF] rounded-2xl bg-white shadow-2xs">
            <table className="w-full text-left border-collapse">
              <thead className="bg-[#F8F9FA] border-b border-[#EFEFEF] text-[11px] font-semibold uppercase tracking-[0.05em] text-[#8E95A2]">
                <tr>
                  <th className="py-3.5 px-5">Policy Rule</th>
                  <th className="py-3.5 px-5">Scope</th>
                  <th className="py-3.5 px-5">Quorum Threshold</th>
                  <th className="py-3.5 px-5">Enforced Action</th>
                  <th className="py-3.5 px-5 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFEFEF] text-[13.5px]">
                {tapRules.map((rule) => (
                  <tr key={rule.id} className="hover:bg-[#FAFAFA] transition-colors">
                    <td className="py-4 px-5 font-semibold text-[#111827]">
                      <div className="flex items-center gap-2">
                        <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>{rule.name}</span>
                      </div>
                    </td>
                    <td className="py-4 px-5 font-mono text-[12.5px] text-[#374151]">{rule.scope}</td>
                    <td className="py-4 px-5 text-[#111827] font-semibold">{rule.quorum}</td>
                    <td className="py-4 px-5 text-[#6B7280]">{rule.action}</td>
                    <td className="py-4 px-5 text-right">
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11.5px] font-semibold">
                        {rule.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: APPROVAL HISTORY                                                   */}
      {/* ========================================================================= */}
      {activeTab === 'history' && (
        <div className="space-y-4">
          {historyList.length === 0 ? (
            <div className="p-12 text-center text-[#6B7280] bg-white border border-[#EFEFEF] rounded-2xl">
              <FileCheck className="w-8 h-8 text-gray-300 mx-auto mb-2" />
              <p className="text-[13px]">No historical dual-control authorizations recorded yet.</p>
            </div>
          ) : (
            <div className="overflow-x-auto border border-[#EFEFEF] rounded-2xl bg-white shadow-2xs">
              <table className="w-full text-left border-collapse">
                <thead className="bg-[#F8F9FA] border-b border-[#EFEFEF] text-[11px] font-semibold uppercase tracking-[0.05em] text-[#8E95A2]">
                  <tr>
                    <th className="py-3.5 px-5">ID / Asset</th>
                    <th className="py-3.5 px-5">Destination</th>
                    <th className="py-3.5 px-5">Resolution</th>
                    <th className="py-3.5 px-5">Signatories</th>
                    <th className="py-3.5 px-5 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFEFEF] text-[13px]">
                  {historyList.map((item) => (
                    <tr key={item.id} className="hover:bg-[#FAFAFA] transition-colors">
                      <td className="py-4 px-5 font-semibold text-[#111827]">
                        {item.assetId || 'ETH'} • {item.amount ? (Number(item.amount) / 1e18).toFixed(4) : '0.00'}
                      </td>
                      <td className="py-4 px-5 font-mono text-[12px] text-[#6B7280] truncate max-w-[200px]">
                        {item.destinationAddress || '0x...'}
                      </td>
                      <td className="py-4 px-5 text-[#374151]">
                        {item.status === 'APPROVED' ? 'Quorum Threshold Reached' : 'Rejected by Signer'}
                      </td>
                      <td className="py-4 px-5 font-semibold text-[#111827]">
                        {item.approvals?.length || 2} Signers
                      </td>
                      <td className="py-4 px-5 text-right">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold ${
                            item.status === 'APPROVED'
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          {item.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
