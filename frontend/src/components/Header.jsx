/**
 * @file components/Header.jsx
 * @description Top institutional header redesign matching crypto_vaults_accounts_dashboard.html.
 * Integrates dynamic page headers, workspace switcher, notifications popover, dark pill Transfer button,
 * and activity drawer toggle.
 */

import React, { useState } from 'react';
import {
  Menu,
  ChevronDown,
  Bell,
  Plus,
  PanelRight,
  ShieldCheck,
  Check,
  LogOut,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function Header({
  currentTitle = 'Accounts',
  currentTab = 'accounts',
  onTransferClick,
  onToggleActivity,
  onToggleMobileMenu,
  pendingApprovalsCount = 0,
}) {
  const { user, activeWorkspace, logout } = useAuth();
  const [showWorkspaceMenu, setShowWorkspaceMenu] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [notifDismissed, setNotifDismissed] = useState(false);

  const workspaceName = activeWorkspace?.name || 'copym - anas kp';
  const orgName = user?.organizationName || user?.tenant?.name || 'coffer - Treasury Prod';

  // Dynamic subtitle based on active tab
  const getSubtitle = () => {
    switch (currentTab) {
      case 'accounts':
      case 'vaults':
        return 'Institutional multi-party computation vaults & wallets directory';
      case 'assets':
        return 'Unified cross-vault custody balances, addresses & MPC transfers';
      case 'transactions':
      case 'transfers':
        return 'Audit trail of external settlements and internal vault rebalances';
      case 'whitelisted':
        return 'Authorized destination addresses & counterparty routing rules';
      case 'security':
      case 'approvals':
        return 'Transaction authorization policies & quorum threshold rules';
      case 'developer':
        return 'API keys, webhooks, and institutional integration endpoints';
      case 'docs':
        return 'Full Fireblocks-compatible REST API reference specification';
      case 'settings':
        return 'Tenant configuration, MPC key management, and identity controls';
      default:
        return 'Institutional digital asset custody platform';
    }
  };

  const badgeCount = notifDismissed ? 0 : Math.max(pendingApprovalsCount, 1);

  return (
    <header className="sticky top-0 z-20 h-[68px] bg-white/95 backdrop-blur-xs border-b border-[#EFEFEF] px-5 sm:px-8 lg:px-10 flex items-center justify-between gap-4 select-none shrink-0">
      {/* Left: Mobile Menu + Dynamic Page Title & Subtitle */}
      <div className="flex items-center gap-3 min-w-0">
        {onToggleMobileMenu && (
          <button
            onClick={onToggleMobileMenu}
            className="lg:hidden p-2 -ml-2 rounded-xl text-[#4B5563] hover:bg-[#F4F5F7] cursor-pointer shrink-0"
            aria-label="Open Menu"
          >
            <Menu className="w-5 h-5" />
          </button>
        )}
        <div className="min-w-0">
          <h1 className="text-[18px] sm:text-[19px] font-bold tracking-tight text-[#111827] leading-tight truncate">
            {currentTitle}
          </h1>
          <p className="hidden sm:block text-[11.5px] text-[#6B7280] mt-0.5 truncate">
            {getSubtitle()}
          </p>
        </div>
      </div>

      {/* Right: Workspace Selector, Notification Bell, Transfer +, Panel Toggle */}
      <div className="flex items-center gap-3 sm:gap-4 shrink-0">
        {/* Workspace Selector Dropdown */}
        <div className="relative">
          <button
            onClick={() => {
              setShowWorkspaceMenu(!showWorkspaceMenu);
              setShowNotifications(false);
            }}
            className="text-right group cursor-pointer focus:outline-hidden"
          >
            <div className="text-[10.5px] font-medium text-[#9CA3AF] leading-tight">Workspace</div>
            <div className="flex items-center justify-end gap-1.5 text-[13px] font-semibold text-[#111827] mt-0.5">
              <span className="truncate max-w-[140px] sm:max-w-[200px]">{workspaceName}</span>
              <ChevronDown className="w-3.5 h-3.5 text-[#6B7280] group-hover:text-[#111827] transition shrink-0" />
            </div>
          </button>

          {showWorkspaceMenu && (
            <div
              onMouseLeave={() => setShowWorkspaceMenu(false)}
              className="absolute right-0 mt-2.5 w-64 bg-white rounded-2xl shadow-xl border border-[#EFEFEF] py-2 z-30 animate-row"
            >
              <div className="px-3.5 py-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-[#9CA3AF]">
                Switch Workspace
              </div>
              <div className="w-full px-3.5 py-2 text-left text-[13px] font-semibold text-[#111827] bg-[#F4F5F7] flex items-center justify-between">
                <span className="truncate">{workspaceName}</span>
                <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
              </div>
              <div className="w-full px-3.5 py-2 text-left text-[13px] font-medium text-[#4B5563] hover:bg-[#F4F5F7] flex items-center justify-between transition cursor-pointer">
                <span className="truncate">{orgName}</span>
              </div>
              <div className="pt-2 mt-1 border-t border-[#EFEFEF]">
                <button
                  onClick={logout}
                  className="w-full px-3.5 py-2 text-left text-[12px] font-semibold text-red-600 hover:bg-red-50 flex items-center gap-2 transition cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Log Out</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Notification Bell with Badge */}
        <div className="relative">
          <button
            onClick={() => {
              setShowNotifications(!showNotifications);
              setShowWorkspaceMenu(false);
            }}
            className="relative p-2 rounded-full text-[#4B5563] hover:text-[#111827] hover:bg-[#F4F5F7] transition cursor-pointer"
            aria-label="Notifications"
          >
            <Bell className="w-[19px] h-[19px] stroke-[1.8]" />
            {badgeCount > 0 && (
              <span className="absolute top-1 right-1 min-w-[16px] h-[16px] px-1 rounded-full bg-[#EF4444] text-white text-[10px] font-bold flex items-center justify-center leading-none">
                {badgeCount}
              </span>
            )}
          </button>

          {showNotifications && (
            <div
              onMouseLeave={() => setShowNotifications(false)}
              className="absolute right-0 mt-2.5 w-80 bg-white rounded-2xl shadow-xl border border-[#EFEFEF] p-4 z-30 animate-row"
            >
              <div className="flex items-center justify-between pb-2.5 border-b border-[#EFEFEF]">
                <span className="text-[13px] font-bold text-[#111827]">Pending MPC Approvals</span>
                <button
                  onClick={() => {
                    setNotifDismissed(true);
                    setShowNotifications(false);
                  }}
                  className="text-[11.5px] font-medium text-[#3B82F6] hover:underline cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
              <div className="pt-3 flex items-start gap-3">
                <span className="w-2 h-2 rounded-full bg-amber-500 mt-1.5 shrink-0" />
                <div>
                  <p className="text-[12.5px] font-semibold text-[#111827]">
                    Pending MPC Transfer Approval
                  </p>
                  <p className="text-[11.5px] text-[#6B7280] mt-0.5 leading-relaxed">
                    Outbound settlement awaiting final threshold signature quorum.
                  </p>
                  <span className="text-[10.5px] text-[#9CA3AF] mt-1 block">
                    Active • Quorum 2-of-3
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Primary Dark Pill Button: Transfer + */}
        <button
          onClick={onTransferClick}
          className="inline-flex items-center gap-1.5 sm:gap-2 px-3.5 sm:px-5 py-2 sm:py-2.5 rounded-full bg-[#0B132B] hover:bg-[#1E293B] text-white text-[12.5px] sm:text-[13px] font-semibold shadow-xs transition cursor-pointer"
        >
          <span>Transfer</span>
          <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4 stroke-[2.2]" />
        </button>

        {/* Right Panel Toggle Icon Button (Activity Drawer) */}
        {onToggleActivity && (
          <button
            onClick={onToggleActivity}
            className="p-2 rounded-xl text-[#6B7280] hover:text-[#111827] hover:bg-[#F4F5F7] transition cursor-pointer"
            title="Toggle Live Ledger Feed"
          >
            <PanelRight className="w-[19px] h-[19px] stroke-[1.75]" />
          </button>
        )}
      </div>
    </header>
  );
}
