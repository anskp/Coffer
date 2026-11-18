/**
 * @file components/ActivityDrawer.jsx
 * @description Slide-over drawer displaying recent live MPC custody events & transfers.
 */

import React, { useState, useEffect } from 'react';
import { X, ArrowRight, ArrowUpRight, ArrowDownLeft, RefreshCw, CheckCircle2, Clock, AlertCircle } from 'lucide-react';
import { fetchTransfers } from '../services/api';
import { formatBalance } from '../utils/formatters';

export function ActivityDrawer({ isOpen, onClose, onTransferClick }) {
  const [transfers, setTransfers] = useState([]);
  const [loading, setLoading] = useState(false);

  const loadData = async () => {
    try {
      setLoading(true);
      const res = await fetchTransfers();
      const list = Array.isArray(res) ? res : (res?.items || []);
      setTransfers(list.slice(0, 15));
    } catch (err) {
      console.warn('Failed to load activity transfers:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadData();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="fixed inset-0 z-40 bg-black/25 backdrop-blur-xs animate-in fade-in duration-150"
      />

      {/* Drawer */}
      <aside className="fixed top-0 right-0 z-50 h-screen w-full max-w-[420px] bg-white border-l border-[#EFEFEF] shadow-2xl flex flex-col justify-between animate-in slide-in-from-right duration-200">
        <div>
          {/* Header */}
          <div className="px-6 py-5 border-b border-[#EFEFEF] flex items-center justify-between">
            <div>
              <h3 className="text-[16px] font-bold text-[#111827]">Live Custody Activity</h3>
              <p className="text-[11.5px] text-[#6B7280] mt-0.5">Real-time ledger events &amp; settlements</p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                onClick={loadData}
                disabled={loading}
                className="p-1.5 rounded-lg text-[#6B7280] hover:bg-[#F4F5F7] hover:text-[#111827] transition cursor-pointer"
                title="Refresh Activity"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              </button>
              <button
                onClick={onClose}
                className="p-1.5 rounded-lg text-[#6B7280] hover:bg-[#F4F5F7] hover:text-[#111827] transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Activity Feed List */}
          <div className="p-6 space-y-3 overflow-y-auto max-h-[calc(100vh-140px)]">
            {loading && transfers.length === 0 && (
              <div className="py-12 text-center text-[#9CA3AF] text-xs">
                <RefreshCw className="w-5 h-5 animate-spin mx-auto text-blue-600 mb-2" />
                <span>Loading recent transfers...</span>
              </div>
            )}

            {!loading && transfers.length === 0 && (
              <div className="py-12 text-center text-[#9CA3AF] text-xs space-y-1">
                <Clock className="w-8 h-8 text-[#CBD5E1] mx-auto mb-2" />
                <p className="font-semibold text-[#111827]">No Transfers Yet</p>
                <p className="text-[11px] text-[#6B7280]">
                  Transactions initiated in your workspace will appear here.
                </p>
              </div>
            )}

            {transfers.map((tx) => {
              const isOut = tx.type !== 'DEPOSIT';
              const isSuccess = tx.status === 'COMPLETED' || tx.status === 'CONFIRMED';
              const isPending = tx.status === 'PENDING' || tx.status === 'SUBMITTED' || tx.status === 'BROADCASTING';

              return (
                <div
                  key={tx.id}
                  className="p-3.5 rounded-xl border border-[#EFEFEF] bg-[#F9FAFB] hover:bg-white hover:shadow-xs transition space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div
                        className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                          isOut ? 'bg-amber-50 text-amber-600' : 'bg-emerald-50 text-emerald-600'
                        }`}
                      >
                        {isOut ? <ArrowUpRight className="w-4 h-4" /> : <ArrowDownLeft className="w-4 h-4" />}
                      </div>
                      <div>
                        <div className="font-semibold text-[#111827]">
                          {tx.type || 'TRANSFER'}
                        </div>
                        <div className="text-[10.5px] text-[#9CA3AF]">
                          {tx.createdAt ? new Date(tx.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Recent'}
                        </div>
                      </div>
                    </div>

                    <div className="text-right">
                      <div className="font-mono font-bold text-[#111827]">
                        {formatBalance(tx.amount, tx.assetId)} {tx.assetId}
                      </div>
                      <span
                        className={`text-[9.5px] font-bold px-1.5 py-0.5 rounded-full ${
                          isSuccess
                            ? 'bg-emerald-50 text-emerald-600'
                            : isPending
                            ? 'bg-amber-50 text-amber-600'
                            : 'bg-red-50 text-red-600'
                        }`}
                      >
                        {tx.status}
                      </span>
                    </div>
                  </div>

                  {/* Destination info */}
                  <div className="pt-2 border-t border-[#EFEFEF] flex justify-between text-[11px] text-[#6B7280]">
                    <span>Target:</span>
                    <span className="font-mono text-[#111827] truncate max-w-[200px]">
                      {tx.destinationAddress || tx.destinationVaultId || 'Internal'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="p-6 border-t border-[#EFEFEF] bg-white">
          <button
            onClick={() => {
              onClose();
              if (onTransferClick) onTransferClick();
            }}
            className="w-full py-2.5 px-4 rounded-full bg-[#0B132B] hover:bg-[#1E293B] text-white text-[13px] font-semibold transition flex items-center justify-center gap-2 cursor-pointer shadow-xs"
          >
            <span>New Transfer</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </aside>
    </>
  );
}

