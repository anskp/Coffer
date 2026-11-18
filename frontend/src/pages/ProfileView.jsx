/**
 * @file pages/ProfileView.jsx
 * @description Operator Profile & Security View matching coffer_institutional_custody_sidebar_settings_popover.html.
 * Displays institutional signer identity, paired cosigner enclave details, 2FA TOTP configuration,
 * password rotation, and cryptographic key attestation.
 */

import React from 'react';
import {
  ShieldCheck,
  Smartphone,
  Lock,
  KeyRound,
  LogOut,
  Building2,
  CheckCircle2,
  Cpu,
  Fingerprint,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

function getInitials(name) {
  if (!name) return 'MA';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function ProfileView({ onOpenActionModal }) {
  const { user, activeWorkspace } = useAuth();

  const userName = user?.name || 'Administrator';
  const userEmail = user?.email || 'admin@coffer.local';
  const userRole = user?.role || 'Approver';
  const workspaceTitle = activeWorkspace?.name || 'Main Treasury';
  const orgName = user?.organizationName || user?.tenant?.name || 'Coffer Institutional Custody';
  const userInitials = getInitials(userName);

  return (
    <div className="p-6 sm:p-8 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="pb-5 border-b border-[#EFEFEF]">
        <div className="flex items-center gap-2.5">
          <h2 className="text-[22px] font-bold tracking-[-0.02em] text-[#111827]">
            Operator Profile &amp; Security
          </h2>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11.5px] font-semibold">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            Session Attested
          </span>
        </div>
        <p className="text-[13px] text-[#6B7280] mt-1">
          Manage your institutional signer credentials, 2FA authenticator device, and active console session.
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left Column: Operator Identity Card */}
        <div className="xl:col-span-5 p-6 rounded-2xl border border-[#EFEFEF] bg-white flex flex-col justify-between space-y-6 shadow-2xs">
          <div className="space-y-5">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-full bg-gradient-to-tr from-[#111827] via-[#273043] to-[#4F46E5] text-white font-bold text-[18px] flex items-center justify-center shrink-0 ring-4 ring-[#F4F5F7] shadow-xs">
                {userInitials}
              </div>
              <div className="min-w-0">
                <h3 className="text-[17px] font-bold text-[#111827] truncate leading-tight">
                  {userName}
                </h3>
                <p className="text-[13px] font-mono text-[#6B7280] mt-0.5 truncate">{userEmail}</p>
                <span className="inline-block mt-2 px-2.5 py-0.5 rounded-full bg-[#F4F5F7] text-[11.5px] font-semibold text-[#111827]">
                  {userRole === 'ADMIN' ? 'Master Custody Admin' : 'MPC Quorum Approver'}
                </span>
              </div>
            </div>

            <div className="divide-y divide-[#EFEFEF] border-t border-[#EFEFEF] text-[13px]">
              <div className="py-3 flex items-center justify-between">
                <span className="text-[#6B7280]">Active Workspace</span>
                <span className="font-semibold text-[#111827]">{workspaceTitle}</span>
              </div>
              <div className="py-3 flex items-center justify-between">
                <span className="text-[#6B7280]">Organization</span>
                <span className="font-semibold text-[#111827] truncate max-w-[200px]">{orgName}</span>
              </div>
              <div className="py-3 flex items-center justify-between">
                <span className="text-[#6B7280]">Quorum Group</span>
                <span className="font-semibold text-[#111827]">Treasury Signers (3-of-5)</span>
              </div>
              <div className="py-3 flex items-center justify-between">
                <span className="text-[#6B7280]">Cosigner Device</span>
                <span className="font-semibold text-emerald-700 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  iOS Secure Enclave • Paired
                </span>
              </div>
              <div className="py-3 flex items-center justify-between">
                <span className="text-[#6B7280]">Signing Protocol</span>
                <span className="font-mono text-[12px] font-semibold text-[#111827]">
                  MPC-CMP (SECP256K1 / ED25519)
                </span>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-[#EFEFEF] flex items-center justify-between">
            <span className="text-[12px] text-[#6B7280]">Session attested via TLS 1.3</span>
            <button
              type="button"
              onClick={() => onOpenActionModal?.('logout')}
              className="px-4 py-2 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-600 text-[12.5px] font-semibold transition-colors cursor-pointer flex items-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Log out</span>
            </button>
          </div>
        </div>

        {/* Right Column: Security Cards */}
        <div className="xl:col-span-7 space-y-4">
          {/* 2FA Card */}
          <div className="p-6 rounded-2xl border border-[#EFEFEF] bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xs">
            <div className="space-y-1">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <Smartphone className="w-4 h-4" />
                </div>
                <h4 className="text-[15px] font-bold text-[#111827]">2FA Authenticator (TOTP)</h4>
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11.5px] font-semibold">
                  Active • Authenticator App
                </span>
              </div>
              <p className="text-[13px] text-[#6B7280]">
                Enforces 6-digit TOTP verification on sign-in and MPC quorum transaction approvals.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenActionModal?.('2fa')}
              className="px-4 py-2 rounded-full bg-[#111827] hover:bg-[#1F2937] text-white text-[13px] font-semibold cursor-pointer shrink-0 self-start sm:self-center transition-colors"
            >
              Configure 2FA
            </button>
          </div>

          {/* Password Reset Card */}
          <div className="p-6 rounded-2xl border border-[#EFEFEF] bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xs">
            <div className="space-y-1">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                  <Lock className="w-4 h-4" />
                </div>
                <h4 className="text-[15px] font-bold text-[#111827]">Reset Password</h4>
              </div>
              <p className="text-[13px] text-[#6B7280]">
                Last rotated 14 days ago (04 Nov 2026). Institutional security policy recommends 90-day key lifecycle.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenActionModal?.('resetPassword')}
              className="px-4 py-2 rounded-full border border-[#E5E7EB] hover:bg-[#F4F5F7] text-[#111827] text-[13px] font-semibold cursor-pointer shrink-0 self-start sm:self-center transition-colors"
            >
              Reset Password
            </button>
          </div>

          {/* Hardware & Key Attestation Card */}
          <div className="p-6 rounded-2xl border border-[#EFEFEF] bg-white space-y-4 shadow-2xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center">
                  <Fingerprint className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-[15px] font-bold text-[#111827]">Cryptographic Key Attestation</h4>
                  <p className="text-[12px] text-[#6B7280]">Hardware-enforced MPC node key share</p>
                </div>
              </div>
              <span className="px-2 py-0.5 rounded-full bg-[#F4F5F7] text-[#374151] font-mono text-[11px] font-semibold">
                FIPS 140-3 Level 4
              </span>
            </div>

            <div className="p-3.5 bg-[#F8FAFC] border border-[#EFEFEF] rounded-xl space-y-2 text-[12px]">
              <div className="flex justify-between items-center">
                <span className="text-[#6B7280]">Node Share Fingerprint:</span>
                <span className="font-mono text-[#111827] font-semibold">
                  0x7a89f921...c1e488b2
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-[#6B7280]">Enclave Status:</span>
                <span className="font-semibold text-emerald-700 flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                  Remote Attestation Verified (SGX-DCAP)
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

