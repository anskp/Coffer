/**
 * @file components/Sidebar.jsx
 * @description Institutional Navigation Sidebar & Floating Settings Popover.
 * Exactly matches coffer_institutional_custody_sidebar_settings_popover.html:
 *  - 260px expanded / 68px collapsed rail mode with floating hover tooltips
 *  - Coffer 4-petal vector SVG emblem and brand wordmark
 *  - Top header row with Quick Search (⌘K) and collapse toggle
 *  - Primary navigation stack (Accounts, Assets, NFTs, Whitelisted addresses, Transaction history)
 *  - Collapsible Platform section with animated chevron
 *  - Sticky bottom footer with live user profile trigger and Settings gear button
 *  - Floating Gemini-aligned Settings Popover with governance sub-tabs and security actions
 *  - Full functional navigation with zero menu removals
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  ChevronRight,
  Shield,
  Code2,
  Network,
  Activity,
  BookOpen,
  Users,
  ShieldCheck,
  CheckSquare,
  Clock,
  Smartphone,
  Lock,
  Sliders,
  LogOut,
  ChevronDown,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { fetchCrmUsers, fetchGroups, fetchAuditLogs } from '../services/api';

function getInitials(name) {
  if (!name) return 'MA';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function Sidebar({
  currentTab,
  onNavigate,
  isCollapsed,
  setIsCollapsed,
  mobileOpen,
  setMobileOpen,
  pendingApprovalsCount = 0,
  onOpenSearch,
  onOpenActionModal,
}) {
  const { user, activeWorkspace } = useAuth();
  const [platformExpanded, setPlatformExpanded] = useState(true);
  const [settingsPopoverOpen, setSettingsPopoverOpen] = useState(false);

  // Live counts for Settings Popover badges
  const [userCount, setUserCount] = useState(null);
  const [quorumSummary, setQuorumSummary] = useState('3-of-5');
  const [auditCount, setAuditCount] = useState(null);

  const popoverRef = useRef(null);

  useEffect(() => {
    let isMounted = true;
    async function loadPopoverMetrics() {
      try {
        const users = await fetchCrmUsers();
        if (isMounted && Array.isArray(users)) setUserCount(users.length);
      } catch {
        // ignore
      }
      try {
        const groups = await fetchGroups();
        if (isMounted && Array.isArray(groups)) {
          if (groups.length > 0) {
            const first = groups[0];
            setQuorumSummary(first.threshold ? `${first.threshold}-of-${first.members?.length || 5}` : `${groups.length} Groups`);
          }
        }
      } catch {
        // ignore
      }
      try {
        const audits = await fetchAuditLogs(1, 10);
        if (isMounted && audits?.pagination?.total !== undefined) {
          setAuditCount(audits.pagination.total);
        }
      } catch {
        // ignore
      }
    }
    loadPopoverMetrics();
    return () => {
      isMounted = false;
    };
  }, []);

  // Close popover when clicking outside
  useEffect(() => {
    function handleClickOutside(e) {
      if (settingsPopoverOpen && popoverRef.current && !popoverRef.current.contains(e.target)) {
        setSettingsPopoverOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [settingsPopoverOpen]);

  // Primary Navigation Stack
  const primaryNavItems = [
    { id: 'accounts', label: 'Accounts', icon: 'wallet' },
    { id: 'assets', label: 'Assets', icon: 'coins' },
    { id: 'nfts', label: 'NFTs', icon: 'hexagon' },
    { id: 'whitelisted', label: 'Whitelisted addresses', icon: 'book' },
    { id: 'transactions', label: 'Transaction history', icon: 'arrows' },
  ];

  // Platform Navigation Stack (Security & Dev Hub per demo reference)
  const platformNavItems = [
    {
      id: 'security',
      label: 'Security',
      badge: pendingApprovalsCount > 0 ? `${pendingApprovalsCount} Pending` : 'TAP Approval',
      icon: 'shield',
    },
    { id: 'developer', label: 'Dev Hub', badge: null, icon: 'code' },
  ];

  const handleItemClick = (tabId, subTab) => {
    setSettingsPopoverOpen(false);
    if (setMobileOpen) setMobileOpen(false);
    onNavigate(tabId, subTab);
  };

  const renderNavIcon = (type) => {
    switch (type) {
      case 'wallet':
        return (
          <svg className="w-[18px] h-[18px] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round">
            <rect x="2" y="5" width="20" height="14" rx="2" />
            <path d="M16 12h2" />
          </svg>
        );
      case 'coins':
        return (
          <svg className="w-[18px] h-[18px] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="9" cy="9" r="6" />
            <path d="M15.5 9.5a6 6 0 1 1-6 6" />
          </svg>
        );
      case 'hexagon':
        return (
          <svg className="w-[18px] h-[18px] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
          </svg>
        );
      case 'book':
        return (
          <svg className="w-[18px] h-[18px] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round">
            <rect x="4" y="3" width="16" height="18" rx="2" />
            <line x1="8" y1="8" x2="16" y2="8" />
            <line x1="8" y1="12" x2="16" y2="12" />
          </svg>
        );
      case 'arrows':
        return (
          <svg className="w-[18px] h-[18px] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="17 1 21 5 17 9" />
            <path d="M3 11V9a4 4 0 0 1 4-4h14" />
            <polyline points="7 23 3 19 7 15" />
            <path d="M21 13v2a4 4 0 0 1-4 4H3" />
          </svg>
        );
      case 'shield':
        return (
          <svg className="w-[18px] h-[18px] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
          </svg>
        );
      case 'code':
        return (
          <svg className="w-[18px] h-[18px] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="16 18 22 12 16 6" />
            <polyline points="8 6 2 12 8 18" />
          </svg>
        );
      case 'network':
        return (
          <svg className="w-[18px] h-[18px] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round">
            <rect x="16" y="16" width="6" height="6" rx="1" />
            <rect x="2" y="16" width="6" height="6" rx="1" />
            <rect x="9" y="2" width="6" height="6" rx="1" />
            <path d="M5 16v-3a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v3" />
            <path d="M12 12V8" />
          </svg>
        );
      case 'apps':
        return (
          <svg className="w-[18px] h-[18px] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
          </svg>
        );
      case 'docs':
        return (
          <svg className="w-[18px] h-[18px] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round">
            <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
            <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
          </svg>
        );
      default:
        return null;
    }
  };

  const userName = user?.name || 'Administrator';
  const userRole = user?.role || 'Approver';
  const workspaceTitle = activeWorkspace?.name || 'Main Treasury';
  const userInitials = getInitials(userName);

  return (
    <>
      {/* Mobile Sidebar Backdrop */}
      {mobileOpen && (
        <div
          onClick={() => setMobileOpen && setMobileOpen(false)}
          className="fixed inset-0 z-30 bg-black/30 backdrop-blur-[1px] lg:hidden"
        />
      )}

      {/* Main Sidebar Aside Container */}
      <aside
        id="appSidebar"
        className={`fixed lg:static inset-y-0 left-0 z-40 shrink-0 bg-[#F8F9FA] border-r border-[#EFEFEF] flex flex-col justify-between select-none ${isCollapsed ? 'w-[68px]' : 'w-[260px]'
          } ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
        aria-label="Primary Workspace Sidebar"
      >
        {/* TOP SECTION: BRAND HEADER + PRIMARY & PLATFORM NAVIGATION */}
        <div className="flex flex-col flex-1 min-h-0">
          {/* Top Header Row: Logo left, Quick Search & Collapse Toggle right */}
          <div
            className={`h-[56px] flex items-center shrink-0 ${isCollapsed ? 'px-0 justify-center' : 'px-4 justify-between'
              }`}
          >
            {/* Coffer Brand Lockup */}
            <button
              type="button"
              onClick={() => handleItemClick('accounts')}
              title="Coffer Institutional Custody"
              className="inline-flex items-center gap-2.5 focus:outline-none cursor-pointer group"
            >
              <img
                src="/logo.png"
                alt="Coffer Logo"
                className="w-7 h-7 shrink-0 object-contain transition-transform duration-150 group-hover:scale-105"
              />
              {!isCollapsed && (
                <span className="text-[19px] font-bold tracking-[-0.03em] text-[#111827]">coffer</span>
              )}
            </button>

            {/* Right Controls: Quick Search & Panel Collapse Toggle */}
            {!isCollapsed && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={onOpenSearch}
                  title="Quick Search (⌘K)"
                  className="w-8 h-8 rounded-full hover:bg-[#ECEEF1] text-[#4B5563] hover:text-[#111827] flex items-center justify-center transition-colors cursor-pointer"
                >
                  <svg className="w-[17px] h-[17px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="11" cy="11" r="8" />
                    <line x1="21" y1="21" x2="16.65" y2="16.65" />
                  </svg>
                </button>

                <button
                  type="button"
                  onClick={() => setIsCollapsed(true)}
                  title="Collapse sidebar"
                  className="w-8 h-8 rounded-full hover:bg-[#ECEEF1] text-[#4B5563] hover:text-[#111827] flex items-center justify-center transition-colors cursor-pointer"
                >
                  <svg className="w-[17px] h-[17px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="3" width="18" height="18" rx="3" />
                    <line x1="9" y1="3" x2="9" y2="21" />
                  </svg>
                </button>
              </div>
            )}
          </div>

          {/* Collapsed Rail Quick Search Button (Only in 68px mode) */}
          {isCollapsed && (
            <div className="px-3 pt-1 pb-2 flex flex-col items-center">
              <button
                type="button"
                onClick={onOpenSearch}
                className="rail-item relative w-10 h-10 rounded-full hover:bg-[#ECEEF1] text-[#374151] hover:text-[#111827] flex items-center justify-center transition-colors cursor-pointer"
              >
                <svg className="w-[18px] h-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
                <span className="rail-tooltip absolute left-12 z-50 px-2.5 py-1 rounded-lg bg-[#111827] text-white text-[11.5px] font-medium whitespace-nowrap shadow-md">
                  Search (⌘K)
                </span>
              </button>
            </div>
          )}

          {/* Scrollable Navigation Stack */}
          <nav className="flex-1 overflow-y-auto px-3 py-2 space-y-5">
            {/* Primary Custody Navigation Stack */}
            <div className="space-y-0.5">
              {primaryNavItems.map((item) => {
                const isActive = currentTab === item.id;
                if (isCollapsed) {
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleItemClick(item.id)}
                      className={`rail-item relative w-10 h-10 mx-auto rounded-full flex items-center justify-center transition-colors cursor-pointer ${isActive
                          ? 'bg-[#E9ECEF] text-[#111827]'
                          : 'hover:bg-[#ECEEF1] text-[#4B5563] hover:text-[#111827]'
                        }`}
                    >
                      {renderNavIcon(item.icon)}
                      <span className="rail-tooltip absolute left-12 z-50 px-2.5 py-1 rounded-lg bg-[#111827] text-white text-[11.5px] font-medium whitespace-nowrap shadow-md">
                        {item.label}
                      </span>
                    </button>
                  );
                }
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleItemClick(item.id)}
                    className={`w-full px-3 py-2.5 rounded-xl font-medium text-[13.5px] flex items-center justify-between transition-colors cursor-pointer ${isActive
                        ? 'bg-[#ECEEF1] text-[#111827] font-semibold'
                        : 'text-[#374151] hover:text-[#111827] hover:bg-[#ECEEF1]/75'
                      }`}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      {renderNavIcon(item.icon)}
                      <span className="truncate">{item.label}</span>
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Collapsible PLATFORM Section */}
            <div className="pt-1">
              {!isCollapsed && (
                <button
                  type="button"
                  onClick={() => setPlatformExpanded(!platformExpanded)}
                  className="w-full px-3 py-1.5 flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.06em] text-[#6B7280] hover:text-[#111827] transition-colors cursor-pointer"
                >
                  <span>Platform</span>
                  <svg
                    className={`w-3.5 h-3.5 text-[#9CA3AF] transition-transform duration-150 ${platformExpanded ? 'rotate-90' : 'rotate-0'
                      }`}
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <polyline points="9 18 15 12 9 6" />
                  </svg>
                </button>
              )}

              {/* Platform Nav List */}
              <div className={`mt-1 space-y-0.5 ${!isCollapsed && !platformExpanded ? 'hidden' : ''}`}>
                {platformNavItems.map((item) => {
                  const isActive = currentTab === item.id;
                  if (isCollapsed) {
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleItemClick(item.id)}
                        className={`rail-item relative w-10 h-10 mx-auto rounded-full flex items-center justify-center transition-colors cursor-pointer ${isActive
                            ? 'bg-[#E9ECEF] text-[#111827]'
                            : 'hover:bg-[#ECEEF1] text-[#4B5563] hover:text-[#111827]'
                          }`}
                      >
                        {renderNavIcon(item.icon)}
                        <span className="rail-tooltip absolute left-12 z-50 px-2.5 py-1 rounded-lg bg-[#111827] text-white text-[11.5px] font-medium whitespace-nowrap shadow-md">
                          {item.badge ? `${item.label} (${item.badge})` : item.label}
                        </span>
                      </button>
                    );
                  }
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleItemClick(item.id)}
                      className={`w-full px-3 py-2.5 rounded-xl font-medium text-[13.5px] flex items-center justify-between transition-colors cursor-pointer ${isActive
                          ? 'bg-[#ECEEF1] text-[#111827] font-semibold'
                          : 'text-[#374151] hover:text-[#111827] hover:bg-[#ECEEF1]/75'
                        }`}
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        {renderNavIcon(item.icon)}
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.badge && (
                        <span className="px-2 py-0.5 rounded-full bg-white border border-[#E5E7EB] text-[10.5px] font-semibold text-[#4B5563] shrink-0">
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </nav>
        </div>

        {/* BOTTOM STICKY FOOTER: USER PROFILE & SETTINGS GEAR */}
        <div className="p-3 border-t border-[#EFEFEF] bg-[#F8F9FA] shrink-0">
          {/* Expanded Footer Layout */}
          {!isCollapsed ? (
            <div className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-2xl hover:bg-[#ECEEF1]/80 transition-colors">
              <button
                type="button"
                onClick={() => setSettingsPopoverOpen(!settingsPopoverOpen)}
                className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer focus:outline-none flex-1"
              >
                <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-[#111827] via-[#273043] to-[#4F46E5] text-white font-semibold text-[11.5px] flex items-center justify-center shrink-0 ring-2 ring-white shadow-2xs">
                  {userInitials}
                </div>
                <div className="min-w-0">
                  <div className="text-[13px] font-semibold text-[#111827] truncate leading-tight">
                    {userName}
                  </div>
                  <div className="text-[11px] text-[#6B7280] truncate mt-0.5 leading-tight">
                    {userRole} • {workspaceTitle}
                  </div>
                </div>
              </button>

              {/* Settings Gear Icon */}
              <button
                type="button"
                onClick={() => setSettingsPopoverOpen(!settingsPopoverOpen)}
                title="Settings"
                aria-label="Open Settings Menu"
                className="w-8 h-8 rounded-full hover:bg-white text-[#4B5563] hover:text-[#111827] flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                <svg className="w-[17px] h-[17px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="3" />
                  <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
                </svg>
              </button>
            </div>
          ) : (
            /* Collapsed Rail Footer Layout: Gear stacked directly above User Avatar */
            <div className="flex flex-col items-center gap-3 py-1">
              {/* Expand Toggle */}
              <button
                type="button"
                onClick={() => setIsCollapsed(false)}
                title="Expand sidebar"
                className="rail-item relative w-10 h-10 rounded-full hover:bg-[#ECEEF1] text-[#374151] hover:text-[#111827] flex items-center justify-center transition-colors cursor-pointer"
              >
                <svg className="w-[18px] h-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="3" width="18" height="18" rx="3" />
                  <line x1="9" y1="3" x2="9" y2="21" />
                </svg>
                <span className="rail-tooltip absolute left-12 z-50 px-2.5 py-1 rounded-lg bg-[#111827] text-white text-[11.5px] font-medium whitespace-nowrap shadow-md">
                  Expand sidebar
                </span>
              </button>

              <button
                type="button"
                onClick={() => setSettingsPopoverOpen(!settingsPopoverOpen)}
                title="Settings"
                aria-label="Open Settings Menu"
                className="rail-item relative w-10 h-10 rounded-full hover:bg-[#ECEEF1] text-[#374151] hover:text-[#111827] flex items-center justify-center transition-colors cursor-pointer"
              >
                <svg className="w-[18px] h-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="3" />
                  <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
                </svg>
                <span className="rail-tooltip absolute left-12 z-50 px-2.5 py-1 rounded-lg bg-[#111827] text-white text-[11.5px] font-medium whitespace-nowrap shadow-md">
                  Settings
                </span>
              </button>

              <button
                type="button"
                onClick={() => setSettingsPopoverOpen(!settingsPopoverOpen)}
                className="rail-item relative w-8 h-8 rounded-full bg-gradient-to-tr from-[#111827] via-[#273043] to-[#4F46E5] text-white font-semibold text-[11px] flex items-center justify-center ring-2 ring-white shadow-2xs cursor-pointer"
              >
                {userInitials}
                <span className="rail-tooltip absolute left-12 z-50 px-2.5 py-1 rounded-lg bg-[#111827] text-white text-[11.5px] font-medium whitespace-nowrap shadow-md">
                  {userName}
                </span>
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* ===================================================================== */}
      {/* FLOATING WHITE SETTINGS POPOVER MENU (GEMINI ARCHITECTURE)           */}
      {/* ===================================================================== */}
      {settingsPopoverOpen && (
        <div
          ref={popoverRef}
          className={`fixed bottom-4 z-50 w-[312px] rounded-2xl bg-white border border-[#E5E7EB] shadow-xl py-2 popover-animate ${isCollapsed ? 'left-[76px]' : 'left-[268px]'
            }`}
          role="menu"
          aria-label="Workspace Settings Menu"
        >
          {/* 1. FIRST ITEM: PROFILE (PROMINENT) */}
          <div className="px-1.5">
            <button
              type="button"
              onClick={() => handleItemClick('profile')}
              className="w-full px-2.5 py-2.5 rounded-xl bg-[#F8F9FA] hover:bg-[#F1F3F6] flex items-center justify-between text-left transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-full bg-gradient-to-tr from-[#111827] via-[#273043] to-[#4F46E5] text-white font-semibold text-[11px] flex items-center justify-center shrink-0">
                  {userInitials}
                </span>
                <span className="min-w-0">
                  <span className="block text-[13px] font-semibold text-[#111827] truncate leading-tight">
                    Profile
                  </span>
                  <span className="block text-[11px] text-[#6B7280] truncate mt-0.5 leading-tight">
                    {userName} • {userRole}
                  </span>
                </span>
              </span>
              <svg className="w-3.5 h-3.5 text-[#9CA3AF] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="9 18 15 12 9 6" />
              </svg>
            </button>
          </div>

          <div className="my-1.5 border-t border-[#EFEFEF]" />

          {/* 2. WORKSPACE & GOVERNANCE */}
          <div className="px-3.5 pt-1 pb-1 text-[11px] font-semibold text-[#8E95A2] tracking-wide">
            Workspace &amp; Governance
          </div>
          <div className="px-1.5 space-y-0.5">
            <button
              type="button"
              onClick={() => handleItemClick('settings', 'users')}
              className="w-full px-2.5 py-2 rounded-xl hover:bg-[#F4F5F7] flex items-center justify-between text-[13px] font-medium text-[#111827] transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2.5">
                <svg className="w-4 h-4 text-[#4B5563]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
                  <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                  <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>
                <span>Users &amp; Roles</span>
              </span>
              {userCount !== null && (
                <span className="px-2 py-0.5 rounded-full bg-[#F4F5F7] text-[11px] font-mono font-semibold text-[#374151]">
                  {userCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => handleItemClick('settings', 'quorums')}
              className="w-full px-2.5 py-2 rounded-xl hover:bg-[#F4F5F7] flex items-center justify-between text-[13px] font-medium text-[#111827] transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2.5">
                <svg className="w-4 h-4 text-[#4B5563]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                </svg>
                <span>Quorum Policies</span>
              </span>
              <span className="px-2 py-0.5 rounded-full bg-[#F4F5F7] text-[11px] font-mono font-semibold text-[#374151]">
                {quorumSummary}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleItemClick('settings', 'compliance')}
              className="w-full px-2.5 py-2 rounded-xl hover:bg-[#F4F5F7] flex items-center justify-between text-[13px] font-medium text-[#111827] transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2.5">
                <svg className="w-4 h-4 text-[#4B5563]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
                  <path d="M9 11l3 3L22 4" />
                  <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
                </svg>
                <span>Compliance &amp; Travel Rule</span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleItemClick('settings', 'audit-log')}
              className="w-full px-2.5 py-2 rounded-xl hover:bg-[#F4F5F7] flex items-center justify-between text-[13px] font-medium text-[#111827] transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2.5">
                <svg className="w-4 h-4 text-[#4B5563]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
                  <circle cx="12" cy="12" r="10" />
                  <polyline points="12 6 12 12 16 14" />
                </svg>
                <span>Audit Log</span>
              </span>
              {auditCount !== null && (
                <span className="px-2 py-0.5 rounded-full bg-[#F4F5F7] text-[11px] font-mono font-semibold text-[#374151]">
                  {auditCount}
                </span>
              )}
            </button>
          </div>

          <div className="my-1.5 border-t border-[#EFEFEF]" />

          {/* 3. INTEGRATIONS & ECOSYSTEM */}
          <div className="px-3.5 pt-1 pb-1 text-[11px] font-semibold text-[#8E95A2] tracking-wide">
            Integrations &amp; Ecosystem
          </div>
          <div className="px-1.5 space-y-0.5">
            <button
              type="button"
              onClick={() => handleItemClick('connections')}
              className="w-full px-2.5 py-2 rounded-xl hover:bg-[#F4F5F7] flex items-center justify-between text-[13px] font-medium text-[#111827] transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2.5">
                <svg className="w-4 h-4 text-[#4B5563]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
                  <rect x="16" y="16" width="6" height="6" rx="1" />
                  <rect x="2" y="16" width="6" height="6" rx="1" />
                  <rect x="9" y="2" width="6" height="6" rx="1" />
                  <path d="M5 16v-3a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v3" />
                  <path d="M12 12V8" />
                </svg>
                <span>Connections</span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleItemClick('apps')}
              className="w-full px-2.5 py-2 rounded-xl hover:bg-[#F4F5F7] flex items-center justify-between text-[13px] font-medium text-[#111827] transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2.5">
                <svg className="w-4 h-4 text-[#4B5563]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
                  <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
                </svg>
                <span>Financial apps</span>
              </span>
            </button>

            <a
              href="/docs"
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setSettingsPopoverOpen(false)}
              className="w-full px-2.5 py-2 rounded-xl hover:bg-[#F4F5F7] flex items-center justify-between text-[13px] font-medium text-[#111827] transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2.5">
                <svg className="w-4 h-4 text-[#4B5563]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
                  <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
                  <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
                </svg>
                <span>API Documentation</span>
              </span>
              <svg className="w-3.5 h-3.5 text-[#9CA3AF]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                <polyline points="15 3 21 3 21 9" />
                <line x1="10" y1="14" x2="21" y2="3" />
              </svg>
            </a>
          </div>

          <div className="my-1.5 border-t border-[#EFEFEF]" />

          {/* 4. PREFERENCES & SECURITY */}
          <div className="px-3.5 pt-1 pb-1 text-[11px] font-semibold text-[#8E95A2] tracking-wide">
            Preferences &amp; Security
          </div>
          <div className="px-1.5 space-y-0.5">
            <button
              type="button"
              onClick={() => {
                setSettingsPopoverOpen(false);
                onOpenActionModal?.('2fa');
              }}
              className="w-full px-2.5 py-2 rounded-xl hover:bg-[#F4F5F7] flex items-center justify-between text-[13px] font-medium text-[#111827] transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2.5">
                <svg className="w-4 h-4 text-[#4B5563]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
                  <rect x="5" y="2" width="14" height="20" rx="2" ry="2" />
                  <line x1="12" y1="18" x2="12.01" y2="18" />
                </svg>
                <span>2FA Authenticator</span>
              </span>
              <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-semibold">
                Active
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setSettingsPopoverOpen(false);
                onOpenActionModal?.('resetPassword');
              }}
              className="w-full px-2.5 py-2 rounded-xl hover:bg-[#F4F5F7] flex items-center justify-between text-[13px] font-medium text-[#111827] transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2.5">
                <svg className="w-4 h-4 text-[#4B5563]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
                  <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                  <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
                <span>Reset Password</span>
              </span>
              <svg className="w-3.5 h-3.5 text-[#9CA3AF]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="9 18 15 12 9 6" />
              </svg>
            </button>

            <button
              type="button"
              onClick={() => handleItemClick('settings', 'general')}
              className="w-full px-2.5 py-2 rounded-xl hover:bg-[#F4F5F7] flex items-center justify-between text-[13px] font-medium text-[#111827] transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2.5">
                <svg className="w-4 h-4 text-[#4B5563]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
                  <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                  <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                </svg>
                <span>General &amp; Notifications</span>
              </span>
            </button>
          </div>

          <div className="my-1.5 border-t border-[#EFEFEF]" />

          {/* 4. SESSION: LOG OUT */}
          <div className="px-1.5">
            <button
              type="button"
              onClick={() => {
                setSettingsPopoverOpen(false);
                onOpenActionModal?.('logout');
              }}
              className="w-full px-2.5 py-2 rounded-xl hover:bg-rose-50 flex items-center justify-between text-[13px] font-semibold text-rose-600 transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2.5">
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                  <polyline points="16 17 21 12 16 7" />
                  <line x1="21" y1="12" x2="9" y2="12" />
                </svg>
                <span>Log out</span>
              </span>
            </button>
          </div>
        </div>
      )}
    </>
  );
}
