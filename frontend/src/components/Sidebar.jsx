/**
 * @file components/Sidebar.jsx
 * @description Exact Fireblocks-style institutional navigation sidebar for COFFER.
 */

import React, { useState } from 'react';
import {
  Wallet,
  Coins,
  Hexagon,
  BookMarked,
  ArrowUpDown,
  Network,
  Activity,
  Shield,
  Code2,
  BookOpen,
  Settings,
  HelpCircle,
  PanelLeftClose,
  PanelLeftOpen,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function Sidebar({ currentTab, setCurrentTab, isCollapsed, setIsCollapsed }) {
  const { user } = useAuth();
  const [openSections, setOpenSections] = useState({ products: true });

  const toggleSection = (sec) => {
    setOpenSections((prev) => ({ ...prev, [sec]: !prev[sec] }));
  };

  const navItems = [
    { id: 'accounts', label: 'Accounts', icon: Wallet },
    { id: 'assets', label: 'Assets', icon: Coins },
    { id: 'nfts', label: 'NFTs', icon: Hexagon },
    { id: 'whitelisted', label: 'Whitelisted addresses', icon: BookMarked },
    { id: 'transactions', label: 'Transaction history', icon: ArrowUpDown },
  ];

  const productItems = [
    { id: 'connections', label: 'Connections', icon: Network },
    { id: 'apps', label: 'Financial apps', icon: Activity },
    { id: 'security', label: 'Security', icon: Shield },
    { id: 'developer', label: 'Developer center', icon: Code2 },
    { id: 'docs', label: 'API Documentation', icon: BookOpen },
  ];

  // User initial avatar
  const initial = (user?.name || user?.email || 'A')[0].toUpperCase();

  return (
    <aside
      className={`${
        isCollapsed ? 'w-16' : 'w-60'
      } bg-white border-r border-[#E5E7EB] flex flex-col justify-between h-screen select-none shrink-0 transition-all duration-200 z-20`}
    >
      <div className="flex flex-col h-full overflow-hidden">
        {/* Brand Header */}
        <div className="h-14 flex items-center px-4 border-b border-[#E5E7EB] gap-2.5 shrink-0">
          <div className="w-8 h-8 flex items-center justify-center shrink-0">
            <img src="/logo.png" alt="COFFER" className="w-8 h-8 object-contain" />
          </div>
          {!isCollapsed && (
            <span className="font-bold text-lg tracking-tight text-[#0F1E36]">COFFER</span>
          )}
        </div>

        {/* Scrollable Navigation */}
        <div className="flex-1 overflow-y-auto p-2 space-y-4">
          {/* Main items */}
          <nav className="space-y-0.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = currentTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setCurrentTab(item.id)}
                  title={isCollapsed ? item.label : undefined}
                  className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-[13px] font-medium transition-colors ${
                    isActive
                      ? 'bg-[#F1F5F9] text-[#0F1E36] font-semibold'
                      : 'text-[#475569] hover:text-[#0F1E36] hover:bg-[#F8FAFC]'
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#0F1E36]' : 'text-[#64748B]'}`} />
                  {!isCollapsed && <span>{item.label}</span>}
                </button>
              );
            })}
          </nav>

          {/* Products section */}
          <div>
            {!isCollapsed && (
              <div
                onClick={() => toggleSection('products')}
                className="px-3 py-1 text-[11px] font-semibold text-[#94A3B8] uppercase tracking-wider flex items-center justify-between cursor-pointer hover:text-[#64748B]"
              >
                <span>Products</span>
                {openSections.products ? (
                  <ChevronDown className="w-3.5 h-3.5 text-[#94A3B8]" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5 text-[#94A3B8]" />
                )}
              </div>
            )}

            {(openSections.products || isCollapsed) && (
              <div className="space-y-0.5 mt-0.5">
                {productItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = currentTab === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => setCurrentTab(item.id)}
                      title={isCollapsed ? item.label : undefined}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-[13px] font-medium transition-colors ${
                        isActive
                          ? 'bg-[#F1F5F9] text-[#0F1E36] font-semibold'
                          : 'text-[#475569] hover:text-[#0F1E36] hover:bg-[#F8FAFC]'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#0F1E36]' : 'text-[#64748B]'}`} />
                        {!isCollapsed && <span>{item.label}</span>}
                      </div>
                      {!isCollapsed && item.id !== 'developer' && (
                        <ChevronDown className="w-3.5 h-3.5 text-[#94A3B8]" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Bottom Footer (matching Image 2) */}
        <div className="h-14 border-t border-[#E5E7EB] px-3 flex items-center justify-between shrink-0 bg-white">
          <div className="flex items-center gap-2.5">
            {/* User Initial Circle (Magenta like Fireblocks) */}
            <div className="w-7 h-7 rounded-full bg-[#D946EF] flex items-center justify-center text-white text-xs font-bold shrink-0">
              {initial}
            </div>

            {/* Settings Icon */}
            <button
              onClick={() => setCurrentTab('settings')}
              title="Settings"
              className={`p-1.5 rounded-lg transition-colors ${
                currentTab === 'settings'
                  ? 'text-[#0F1E36] bg-[#F1F5F9]'
                  : 'text-[#64748B] hover:text-[#0F1E36] hover:bg-[#F8FAFC]'
              }`}
            >
              <Settings className="w-4 h-4" />
            </button>

            {/* Help / Docs */}
            <a
              href="/docs"
              target="_blank"
              rel="noreferrer"
              title="API Documentation"
              className="p-1.5 rounded-lg text-[#64748B] hover:text-[#0F1E36] hover:bg-[#F8FAFC] transition-colors"
            >
              <HelpCircle className="w-4 h-4" />
            </a>
          </div>

          {/* Collapse Panel Button */}
          <button
            onClick={() => setIsCollapsed(!isCollapsed)}
            title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="p-1.5 rounded-lg text-[#64748B] hover:text-[#0F1E36] hover:bg-[#F8FAFC] transition-colors"
          >
            {isCollapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>
    </aside>
  );
}
