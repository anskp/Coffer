/**
 * @file components/Header.jsx
 * @description Top institutional header styled with crisp white theme matching demo HTML,
 * dark typography, and minimalist layout.
 */

import React, { useState, useEffect } from 'react';
import {
  Menu,
  ChevronDown,
  Bell,
  Plus,
  PanelRight,
  LogOut,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { fetchWorkspaces } from '../services/api';

export function Header({
  currentTitle = 'Accounts',
  onTransferClick,
  onToggleActivity,
  onToggleMobileMenu,
  pendingApprovalsCount = 0,
}) {
  const { user, activeWorkspace, setActiveWorkspace, logout } = useAuth();
  const [showWorkspaceMenu, setShowWorkspaceMenu] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [notifDismissed, setNotifDismissed] = useState(false);
  const [workspacesList, setWorkspacesList] = useState([]);

  useEffect(() => {
    let isMounted = true;
    async function loadWs() {
      try {
        const list = await fetchWorkspaces();
        if (isMounted && Array.isArray(list) && list.length > 0) {
          setWorkspacesList(list);
        }
      } catch {
        // ignore
      }
    }
    loadWs();
    return () => {
      isMounted = false;
    };
  }, []);

  const workspaceName = activeWorkspace?.name || user?.workspaces?.[0]?.name || 'Workspace';

  const badgeCount = notifDismissed ? 0 : Math.max(pendingApprovalsCount, 1);

  return (
    <header className="sticky top-0 z-20 h-[56px] bg-white border-b border-[#EFEFEF] px-4 sm:px-7 flex items-center justify-between gap-4 shrink-0">
      {/* Left: Mobile Menu + Clean Page Title (No Subtitle) */}
      <div className="flex items-center gap-3 min-w-0">
        {onToggleMobileMenu && (
          <button
            onClick={onToggleMobileMenu}
            className="lg:hidden p-2 -ml-2 rounded-xl text-[#4B5563] hover:bg-[#F4F5F7] transition cursor-pointer shrink-0"
            aria-label="Open Menu"
          >
            <Menu className="w-5 h-5" />
          </button>
        )}
        <div className="min-w-0">
          <h1 className="text-[17px] font-bold tracking-[-0.02em] text-[#111827] leading-tight truncate">
            {currentTitle}
          </h1>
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
              className="absolute right-0 mt-2.5 w-64 bg-white text-[#111827] rounded-2xl shadow-xl border border-[#EFEFEF] py-2 z-30 animate-row"
            >
              <div className="px-3.5 py-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-[#9CA3AF]">
                Switch Workspace
              </div>
              <div className="space-y-0.5">
                {(workspacesList.length > 0 ? workspacesList : (activeWorkspace ? [activeWorkspace] : [{ id: 'default', name: workspaceName }])).map((ws) => {
                  const isCurrent = activeWorkspace?.id ? ws.id === activeWorkspace.id : ws.name === workspaceName;
                  return (
                    <button
                      key={ws.id || ws.name}
                      type="button"
                      onClick={() => {
                        if (setActiveWorkspace) {
                          setActiveWorkspace(ws);
                          localStorage.setItem('coffer_workspace', JSON.stringify(ws));
                        }
                        setShowWorkspaceMenu(false);
                      }}
                      className={`w-full px-3.5 py-2 text-left text-[13px] flex items-center justify-between transition cursor-pointer ${
                        isCurrent
                          ? 'font-semibold text-[#111827] bg-[#F4F5F7]'
                          : 'font-medium text-[#4B5563] hover:bg-[#F4F5F7]'
                      }`}
                    >
                      <span className="truncate">{ws.name}</span>
                      {isCurrent && <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />}
                    </button>
                  );
                })}
              </div>
              <div className="pt-2 mt-1 border-t border-[#EFEFEF]">
                <button
                  type="button"
                  onClick={logout}
                  className="w-full px-3.5 py-2 text-left text-[12px] font-semibold text-rose-600 hover:bg-rose-50 flex items-center gap-2 transition cursor-pointer"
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
              <span className="absolute top-1 right-1 min-w-[16px] h-[16px] px-1 rounded-full bg-[#EF4444] text-white text-[10px] font-bold flex items-center justify-center leading-none shadow-xs">
                {badgeCount}
              </span>
            )}
          </button>

          {showNotifications && (
            <div
              onMouseLeave={() => setShowNotifications(false)}
              className="absolute right-0 mt-2.5 w-80 bg-white text-[#111827] rounded-2xl shadow-xl border border-[#EFEFEF] p-4 z-30 animate-row"
            >
              <div className="flex items-center justify-between pb-2.5 border-b border-[#EFEFEF]">
                <span className="text-[13px] font-bold text-[#111827]">Pending MPC Approvals</span>
                <button
                  onClick={() => {
                    setNotifDismissed(true);
                    setShowNotifications(false);
                  }}
                  className="text-[11.5px] font-medium text-[#2563EB] hover:underline cursor-pointer"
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
          className="inline-flex items-center gap-1.5 sm:gap-2 px-4 sm:px-5 py-2 sm:py-2.5 rounded-full bg-[#111827] hover:bg-black text-white text-[12.5px] sm:text-[13px] font-bold shadow-xs transition cursor-pointer"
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
export default Header;
