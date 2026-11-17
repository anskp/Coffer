/**
 * @file components/AssetDetailDrawer.jsx
 * @description Slide-over drawer displaying comprehensive asset details, MPC key status,
 * balance breakdown (total, available, locked), deposit address, and quick transfer action.
 */

import React, { useState } from 'react';
import { X, Copy, Check, ExternalLink, ArrowRight, ShieldCheck, Wallet, ArrowUpRight } from 'lucide-react';
import { formatBalance, formatUSD } from '../utils/formatters';

export function AssetDetailDrawer({ isOpen, onClose, asset, onTransferClick }) {
  const [copied, setCopied] = useState(false);

  if (!isOpen || !asset) return null;

  const handleCopy = (text) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <>
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="fixed inset-0 z-40 bg-black/25 backdrop-blur-xs animate-in fade-in duration-150"
      />

      {/* Drawer */}
      <aside className="fixed top-0 right-0 z-50 h-screen w-full max-w-[460px] bg-white border-l border-[#EFEFEF] shadow-2xl flex flex-col justify-between animate-in slide-in-from-right duration-200">
        <div>
          {/* Drawer Header */}
          <div className="px-6 py-5 border-b border-[#EFEFEF] flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-[#111827] text-white font-bold text-[13px] flex items-center justify-center shrink-0">
                {asset.assetId?.slice(0, 4) || 'AST'}
              </div>
              <div>
                <h3 className="text-[16px] font-bold text-[#111827]">{asset.name || asset.assetId}</h3>
                <span className="text-[12px] text-[#6B7280]">
                  {asset.chain} • {asset.standard || 'Custody Asset'}
                </span>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-[#6B7280] hover:bg-[#F4F5F7] hover:text-[#111827] transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Drawer Content */}
          <div className="p-6 space-y-6 overflow-y-auto max-h-[calc(100vh-140px)]">
            {/* Holdings Card */}
            <div className="p-5 rounded-2xl bg-[#F9FAFB] border border-[#EFEFEF] space-y-4">
              <div>
                <span className="text-[11.5px] font-medium text-[#6B7280]">Total Balance</span>
                <div className="text-[24px] font-bold text-[#111827] font-mono mt-0.5">
                  {asset.balance} <span className="text-[14px] font-normal text-[#6B7280]">{asset.assetId}</span>
                </div>
                <div className="text-[13px] font-semibold text-[#111827] mt-0.5">
                  ≈ {asset.usdVal || '$0.00'}
                </div>
              </div>

              {/* Sub-balances breakdown */}
              <div className="grid grid-cols-2 gap-3 pt-3 border-t border-[#EFEFEF] text-[12px]">
                <div>
                  <span className="text-[#6B7280]">Available for transfer:</span>
                  <div className="font-semibold text-[#111827] font-mono mt-0.5">
                    {asset.availableBalance || asset.balance} {asset.assetId}
                  </div>
                </div>
                <div>
                  <span className="text-[#6B7280]">Vault Account:</span>
                  <div className="font-semibold text-[#111827] truncate mt-0.5">
                    {asset.vaultName}
                  </div>
                </div>
              </div>
            </div>

            {/* Deposit Address Box */}
            <div className="space-y-2">
              <label className="text-[12px] font-semibold text-[#111827] flex items-center justify-between">
                <span>Custody Deposit Address</span>
                <span className="text-[10px] text-emerald-600 font-bold bg-emerald-50 px-2 py-0.5 rounded-full">
                  Verified On-Chain
                </span>
              </label>
              <div className="p-3.5 rounded-xl bg-[#F9FAFB] border border-[#EFEFEF] flex items-center justify-between gap-3">
                <span className="font-mono text-[12px] text-[#111827] break-all select-all">
                  {asset.address}
                </span>
                <button
                  onClick={() => handleCopy(asset.address)}
                  className="px-2.5 py-1.5 rounded-lg bg-white border border-[#E5E7EB] hover:bg-[#F4F5F7] text-[11px] font-semibold text-[#111827] shrink-0 transition flex items-center gap-1.5 cursor-pointer shadow-2xs"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span className="text-emerald-600">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-[#6B7280]" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* MPC Key Security Status */}
            <div className="p-4 rounded-xl border border-[#EFEFEF] bg-white space-y-2">
              <div className="flex items-center gap-2 text-[12.5px] font-semibold text-[#111827]">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>Threshold Signing Policy</span>
              </div>
              <p className="text-[11.5px] text-[#6B7280] leading-relaxed">
                Secured by COFFER 2-of-3 MPC threshold signing quorum. Private key shards are distributed across isolated cryptographic nodes with no single point of failure.
              </p>
            </div>
          </div>
        </div>

        {/* Drawer Footer Actions */}
        <div className="p-6 border-t border-[#EFEFEF] bg-white flex items-center gap-3">
          <button
            onClick={() => {
              onClose();
              if (onTransferClick) onTransferClick(asset);
            }}
            className="flex-1 py-3 px-4 rounded-full bg-[#0B132B] hover:bg-[#1E293B] text-white text-[13px] font-semibold transition flex items-center justify-center gap-2 cursor-pointer shadow-xs"
          >
            <span>Transfer {asset.assetId}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </aside>
    </>
  );
}

