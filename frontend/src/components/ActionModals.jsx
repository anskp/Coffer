/**
 * @file components/ActionModals.jsx
 * @description Interactive action modals for 2FA Authenticator, Password Reset, and Logout.
 * Matches coffer_institutional_custody_sidebar_settings_popover.html design and UX.
 */

import React, { useState } from 'react';
import { X, Copy, Check, ShieldCheck, Smartphone, Lock, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function ActionModals({ modalType, onClose, onShowToast }) {
  const { user, logout } = useAuth();

  // 2FA State
  const [twoFactorSecret] = useState('JBSW Y3DP EHPK 3PXP');
  const [twoFactorCode, setTwoFactorCode] = useState('');
  const [copiedSecret, setCopiedSecret] = useState(false);

  // Reset Password State
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  if (!modalType) return null;

  const handleCopySecret = () => {
    navigator.clipboard.writeText(twoFactorSecret);
    setCopiedSecret(true);
    setTimeout(() => setCopiedSecret(false), 2000);
    onShowToast?.('Secret copied to clipboard');
  };

  const handleVerify2fa = (e) => {
    e.preventDefault();
    if (twoFactorCode.length < 6) {
      onShowToast?.('Enter a valid 6-digit authenticator code');
      return;
    }
    onShowToast?.('2FA Authenticator verification active');
    onClose();
  };

  const handleUpdatePassword = (e) => {
    e.preventDefault();
    if (!currentPassword || newPassword.length < 8) {
      onShowToast?.('Enter your current password and a new password (min 8 chars)');
      return;
    }
    if (newPassword !== confirmPassword) {
      onShowToast?.('New password and confirmation do not match');
      return;
    }
    onShowToast?.('Password updated successfully');
    onClose();
  };

  const handleConfirmLogout = () => {
    onClose();
    onShowToast?.('Logged out — Enclave session terminated');
    setTimeout(() => {
      logout?.();
    }, 400);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 backdrop-blur-[2px] p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[440px] rounded-2xl bg-white border border-[#E5E7EB] shadow-2xl overflow-hidden popover-animate"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#EFEFEF]">
          <h3 className="text-[16px] font-semibold text-[#111827]">
            {modalType === '2fa' && '2FA Authenticator'}
            {modalType === 'resetPassword' && 'Reset Workspace Password'}
            {modalType === 'logout' && 'Log out of Coffer'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-[#F4F5F7] hover:bg-[#E5E7EB] flex items-center justify-center text-[#6B7280] transition cursor-pointer"
            aria-label="Close dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        {modalType === '2fa' && (
          <form onSubmit={handleVerify2fa}>
            <div className="px-6 py-5 space-y-4 text-[13px]">
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center justify-between">
                <span className="flex items-center gap-2 font-medium">
                  <Smartphone className="w-4 h-4 text-emerald-600" />
                  <span>Time-Based OTP (TOTP)</span>
                </span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-semibold">
                  Active
                </span>
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-[#111827] mb-1">
                  Manual Entry Secret Key
                </label>
                <div className="flex items-center gap-2">
                  <div className="flex-1 px-3 py-2 rounded-xl bg-[#F8F9FA] border border-[#EFEFEF] font-mono text-[12px] text-[#111827]">
                    {twoFactorSecret}
                  </div>
                  <button
                    type="button"
                    onClick={handleCopySecret}
                    className="p-2 rounded-xl border border-[#EFEFEF] hover:bg-[#F4F5F7] text-[#6B7280] transition cursor-pointer"
                    title="Copy secret key"
                  >
                    {copiedSecret ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-[#111827] mb-1.5">
                  Confirm 6-Digit Authenticator Code
                </label>
                <input
                  type="text"
                  maxLength={6}
                  placeholder="000000"
                  value={twoFactorCode}
                  onChange={(e) => setTwoFactorCode(e.target.value.replace(/\D/g, ''))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#EFEFEF] focus:border-[#111827] outline-none text-center font-mono text-[16px] tracking-widest"
                />
              </div>
            </div>

            <div className="px-6 py-4 border-t border-[#EFEFEF] bg-[#F8F9FA] flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-full border border-[#EFEFEF] bg-white text-[13px] font-medium text-[#111827] hover:bg-[#F4F5F7] transition cursor-pointer"
              >
                Close
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-full bg-[#111827] hover:bg-[#1F2937] text-white text-[13px] font-semibold transition cursor-pointer"
              >
                Verify & Save
              </button>
            </div>
          </form>
        )}

        {modalType === 'resetPassword' && (
          <form onSubmit={handleUpdatePassword}>
            <div className="px-6 py-5 space-y-4 text-[13px]">
              <div>
                <label className="block text-[12px] font-semibold text-[#111827] mb-1.5">
                  Current Password
                </label>
                <input
                  type="password"
                  placeholder="Enter current password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#EFEFEF] focus:border-[#111827] outline-none text-[13.5px]"
                />
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-[#111827] mb-1.5">
                  New Password
                </label>
                <input
                  type="password"
                  placeholder="Minimum 8 characters"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#EFEFEF] focus:border-[#111827] outline-none text-[13.5px]"
                />
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-[#111827] mb-1.5">
                  Confirm New Password
                </label>
                <input
                  type="password"
                  placeholder="Re-enter new password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#EFEFEF] focus:border-[#111827] outline-none text-[13.5px]"
                />
              </div>
            </div>

            <div className="px-6 py-4 border-t border-[#EFEFEF] bg-[#F8F9FA] flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-full border border-[#EFEFEF] bg-white text-[13px] font-medium text-[#111827] hover:bg-[#F4F5F7] transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-full bg-[#111827] hover:bg-[#1F2937] text-white text-[13px] font-semibold transition cursor-pointer"
              >
                Update Password
              </button>
            </div>
          </form>
        )}

        {modalType === 'logout' && (
          <div>
            <div className="px-6 py-5 space-y-4 text-[13px]">
              <p className="text-[13.5px] text-[#374151] leading-relaxed">
                End your active custody console session for{' '}
                <strong className="text-[#111827]">{user?.name || 'Administrator'}</strong> (
                {user?.email || 'admin@coffer.local'})? Local enclave signing keys will be locked immediately.
              </p>
            </div>

            <div className="px-6 py-4 border-t border-[#EFEFEF] bg-[#F8F9FA] flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-full border border-[#EFEFEF] bg-white text-[13px] font-medium text-[#111827] hover:bg-[#F4F5F7] transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmLogout}
                className="px-4 py-2 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-[13px] font-semibold transition cursor-pointer flex items-center gap-1.5"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Log out</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

