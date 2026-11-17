/**
 * @file components/Sidebar.jsx
 * @description Institutional Navigation Sidebar redesign matching crypto_vaults_accounts_dashboard.html.
 * Preserves ALL 11 existing application routes and uses the official company logo.
 */

import React from 'react';
import {
  Wallet,
  Coins,
  Hexagon,
  BookMarked,
  ArrowLeftRight,
  Network,
  Activity,
  Shield,
  Code2,
  BookOpen,
  Settings,
  ChevronRight,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function Sidebar({ currentTab, setCurrentTab, isCollapsed, setIsCollapsed, mobileOpen, setMobileOpen }) {
  const { user } = useAuth();

  const primaryNavItems = [
    { id: 'accounts', label: 'Accounts', icon: Wallet },
    { id: 'assets', label: 'Assets', icon: Coins },
    { id: 'nfts', label: 'NFTs', icon: Hexagon },
    { id: 'whitelisted', label: 'Whitelisted addresses', icon: BookMarked },
    { id: 'transactions', label: 'Transaction history', icon: ArrowLeftRight },
  ];

  const productNavItems = [
    { id: 'connections', label: 'Connections', icon: Network },
    { id: 'apps', label: 'Financial apps', icon: Activity },
    { id: 'security', label: 'Security', icon: Shield },
    { id: 'developer', label: 'Developer center', icon: Code2 },
    { id: 'docs', label: 'API Documentation', icon: BookOpen },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  return (
    <>
      {/* Mobile Backdrop */}
      {mobileOpen && (
        <div
          onClick={() => setMobileOpen && setMobileOpen(false)}
          className="fixed inset-0 z-30 bg-black/25 backdrop-blur-xs lg:hidden"
        />
      )}

      <aside
        className={`fixed lg:sticky top-0 left-0 z-40 h-screen ${
          isCollapsed ? 'w-16' : 'w-[240px]'
        } shrink-0 bg-white border-r border-[#EFEFEF] flex flex-col justify-between transition-all duration-200 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="flex flex-col h-full overflow-hidden">
          {/* Brand Header */}
          <div className="h-[68px] px-5 flex items-center justify-between bg-[#2563EB] border-b border-blue-400/20 shrink-0">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-white/15 p-1 overflow-hidden flex items-center justify-center shrink-0 shadow-2xs">
                <img src="/logo.png" alt="Coffer Logo" className="w-full h-full object-contain" />
              </div>
              {!isCollapsed && (
                <span className="text-[18px] font-extrabold tracking-tight text-white">coffer</span>
              )}
            </div>

            {/* Mobile Close Button */}
            {setMobileOpen && (
              <button
                onClick={() => setMobileOpen(false)}
                className="lg:hidden p-1.5 rounded-lg text-white hover:bg-blue-600/50 transition cursor-pointer"
                aria-label="Close Sidebar"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Primary Navigation */}
          <div className="flex-1 overflow-y-auto px-3 py-4 space-y-4">
            {/* Core Custody Section */}
            <nav className="space-y-1">
              {primaryNavItems.map((item) => {
                const Icon = item.icon;
                const isActive = currentTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      setCurrentTab(item.id);
                      if (setMobileOpen) setMobileOpen(false);
                    }}
                    title={isCollapsed ? item.label : undefined}
                    className={`nav-item w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] font-medium transition cursor-pointer ${
                      isActive
                        ? 'font-bold text-[#111827] bg-[#F4F5F7]'
                        : 'text-[#6B7280] hover:text-[#111827] hover:bg-[#F4F5F7]/70'
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 stroke-[1.8] ${isActive ? 'text-[#111827]' : 'text-[#6B7280]'}`} />
                    {!isCollapsed && <span className="truncate">{item.label}</span>}
                  </button>
                );
              })}
            </nav>

            {/* Platform & Products Section */}
            <div>
              {!isCollapsed && (
                <div className="px-3 pt-2 pb-1 text-[10.5px] font-semibold text-[#9CA3AF] uppercase tracking-wider">
                  Platform
                </div>
              )}
              <nav className="space-y-1">
                {productNavItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = currentTab === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => {
                        setCurrentTab(item.id);
                        if (setMobileOpen) setMobileOpen(false);
                      }}
                      title={isCollapsed ? item.label : undefined}
                      className={`nav-item w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-[13px] font-medium transition cursor-pointer ${
                        isActive
                          ? 'font-bold text-[#111827] bg-[#F4F5F7]'
                          : 'text-[#6B7280] hover:text-[#111827] hover:bg-[#F4F5F7]/70'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Icon className={`w-4 h-4 shrink-0 stroke-[1.8] ${isActive ? 'text-[#111827]' : 'text-[#6B7280]'}`} />
                        {!isCollapsed && <span className="truncate">{item.label}</span>}
                      </div>
                      {!isCollapsed && item.id !== 'developer' && item.id !== 'docs' && item.id !== 'settings' && (
                        <ChevronRight className="w-3.5 h-3.5 text-[#9CA3AF] shrink-0" />
                      )}
                    </button>
                  );
                })}
              </nav>
            </div>
          </div>

          {/* Bottom Workspace Status Indicator (matches HTML) */}
          {!isCollapsed && (
            <div className="px-3.5 py-4 border-t border-[#EFEFEF] shrink-0">
              <div className="px-3.5 py-3 rounded-2xl bg-[#F9FAFB] border border-[#EFEFEF]">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                  <span className="text-[12px] font-bold text-[#111827]">MPC Quorum Active • 2-of-3</span>
                </div>
                <p className="text-[11px] text-[#6B7280] mt-1 leading-relaxed">
                  Hardware-enforced multi-party signing node online.
                </p>
              </div>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
