/**
 * @file components/Header.jsx
 * @description Exact Fireblocks-style top header with workspace selector, transfer button, and alerts.
 */

import React, { useState } from 'react';
import { Bell, Plus, ChevronDown, PanelRight, ExternalLink, CheckCircle2, Shield, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function Header({ currentTitle = 'Settings', onTransferClick }) {
  const { user, activeWorkspace, logout, selectedNetwork, setSelectedNetwork, supportedNetworks = [] } = useAuth();
  const [showWorkspaceMenu, setShowWorkspaceMenu] = useState(false);
  const [showNetworkMenu, setShowNetworkMenu] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);

  const workspaceDisplayName = activeWorkspace?.name || 'Main Treasury';
  const userDisplayName = user?.name || user?.email?.split('@')[0] || 'Operator';
  const orgDisplayName = user?.tenant?.name || user?.organizationName || 'COFFER Custody';
  const activeNet = supportedNetworks.find((n) => n.code === selectedNetwork) || supportedNetworks[0] || {
    name: 'Ethereum Sepolia',
    env: 'TESTNET',
    code: 'ethereum-sepolia',
  };

  return (
    <header className="h-14 bg-white border-b border-[#E5E7EB] px-6 flex items-center justify-between shrink-0 z-10 select-none">
      {/* Page Title & Network Selector */}
      <div className="flex items-center gap-4">
        <h1 className="text-xl font-bold tracking-tight text-[#0F1E36]">
          {currentTitle}
        </h1>

        {/* Network Selector Pill */}
        <div className="relative">
          <button
            onClick={() => {
              setShowNetworkMenu(!showNetworkMenu);
              setShowWorkspaceMenu(false);
              setShowNotifications(false);
            }}
            className="flex items-center gap-2 px-2.5 py-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] hover:bg-[#F1F5F9] text-xs font-semibold text-[#0F1E36] transition-colors cursor-pointer"
          >
            <div className={`w-2 h-2 rounded-full ${activeNet.env === 'MAINNET' ? 'bg-amber-500' : 'bg-emerald-500'}`} />
            <span>{activeNet.name}</span>
            <span
              className={`text-[9px] px-1.5 py-0.2 rounded font-bold uppercase tracking-wider ${
                activeNet.env === 'MAINNET' ? 'bg-amber-100 text-amber-800' : 'bg-blue-100 text-blue-800'
              }`}
            >
              {activeNet.env}
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-[#64748B]" />
          </button>

          {showNetworkMenu && (
            <div
              onMouseLeave={() => setShowNetworkMenu(false)}
              className="absolute left-0 top-9 w-64 bg-white border border-[#E2E8F0] rounded-xl shadow-xl p-2 z-30 text-xs animate-in fade-in zoom-in-95 duration-100"
            >
              <div className="text-[10px] text-[#94A3B8] font-bold uppercase tracking-wider px-2 py-1">
                EVM Networks (Part 3)
              </div>
              {supportedNetworks.map((net) => (
                <button
                  key={net.code}
                  onClick={() => {
                    setSelectedNetwork(net.code);
                    setShowNetworkMenu(false);
                  }}
                  className={`w-full flex items-center justify-between p-2 rounded-lg text-left transition-colors cursor-pointer ${
                    selectedNetwork === net.code
                      ? 'bg-[#F1F5F9] font-bold text-[#0F1E36]'
                      : 'hover:bg-[#F8FAFC] text-[#475569]'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <div
                      className={`w-2 h-2 rounded-full ${
                        net.env === 'MAINNET' ? 'bg-amber-500' : 'bg-emerald-500'
                      }`}
                    />
                    <div>
                      <div className="font-semibold text-[#0F1E36]">{net.name}</div>
                      <div className="text-[10px] text-[#94A3B8]">Chain ID: {net.chainId}</div>
                    </div>
                  </div>
                  <span
                    className={`text-[9px] px-1.5 py-0.5 rounded font-bold uppercase ${
                      net.env === 'MAINNET' ? 'bg-amber-100 text-amber-800' : 'bg-blue-100 text-blue-800'
                    }`}
                  >
                    {net.env}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Right Controls */}
      <div className="flex items-center gap-5">
        {/* Workspace Dropdown */}
        <div className="relative">
          <div
            onClick={() => {
              setShowWorkspaceMenu(!showWorkspaceMenu);
              setShowNotifications(false);
            }}
            className="flex flex-col items-end cursor-pointer group select-none"
          >
            <span className="text-[10px] text-[#94A3B8] font-medium leading-tight">Workspace</span>
            <div className="flex items-center gap-1 text-xs font-semibold text-[#0F1E36] group-hover:text-blue-600 transition-colors">
              <span>{workspaceDisplayName} - {userDisplayName}</span>
              <ChevronDown className="w-3.5 h-3.5 text-[#64748B]" />
            </div>
          </div>

          {/* Workspace Dropdown Menu */}
          {showWorkspaceMenu && (
            <div
              onMouseLeave={() => setShowWorkspaceMenu(false)}
              className="absolute right-0 top-11 w-64 bg-white border border-[#E2E8F0] rounded-xl shadow-xl p-3 z-30 text-xs animate-in fade-in zoom-in-95 duration-100"
            >
              <div className="border-b border-[#F1F5F9] pb-2 mb-2">
                <div className="text-[10px] text-[#94A3B8] font-semibold uppercase tracking-wider">Current Organization</div>
                <div className="font-bold text-[#0F1E36] text-sm">{orgDisplayName}</div>
                <div className="text-[11px] text-[#64748B] font-mono mt-0.5">Workspace: {workspaceDisplayName}</div>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between p-2 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]">
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-emerald-500" />
                    <span className="font-semibold text-[#0F1E36]">{workspaceDisplayName}</span>
                  </div>
                  <span className="text-[10px] text-emerald-600 font-bold">Active</span>
                </div>
              </div>

              <div className="pt-2 mt-2 border-t border-[#F1F5F9]">
                <button
                  onClick={logout}
                  className="w-full flex items-center gap-2 p-2 rounded-lg text-red-600 hover:bg-red-50 font-semibold transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Log Out of Console</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Notifications Bell with Badge */}
        <div className="relative">
          <button
            onClick={() => {
              setShowNotifications(!showNotifications);
              setShowWorkspaceMenu(false);
            }}
            className="relative cursor-pointer text-[#64748B] hover:text-[#0F1E36] transition-colors p-1"
          >
            <Bell className="w-4 h-4" />
            <span className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-[#EF4444] text-white text-[9px] font-bold flex items-center justify-center">
              1
            </span>
          </button>

          {/* Notifications Dropdown */}
          {showNotifications && (
            <div
              onMouseLeave={() => setShowNotifications(false)}
              className="absolute right-0 top-10 w-80 bg-white border border-[#E2E8F0] rounded-xl shadow-xl p-4 z-30 text-xs animate-in fade-in zoom-in-95 duration-100"
            >
              <div className="flex items-center justify-between border-b border-[#F1F5F9] pb-2 mb-3">
                <h4 className="font-bold text-[#0F1E36]">System Notifications</h4>
                <span className="text-[10px] font-semibold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full">1 New</span>
              </div>
              <div className="space-y-2.5">
                <div className="p-2.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#0F1E36] text-[11px]">MPCIUM Cluster Online</span>
                    <span className="text-[10px] text-[#94A3B8]">Just now</span>
                  </div>
                  <p className="text-[11px] text-[#64748B]">
                    3-of-3 MPC threshold signing nodes verified and healthy for SECP256K1 and ED25519.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Navy Transfer Action Button (Matching Image 1) */}
        <button
          onClick={onTransferClick}
          className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#0F1E36] hover:bg-[#1E293B] text-white text-xs font-semibold shadow-xs transition-all cursor-pointer"
        >
          <span>Transfer</span>
          <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
        </button>

        {/* Right Panel Toggle Icon */}
        <button className="text-[#94A3B8] hover:text-[#64748B] transition-colors p-1" title="Side Panel">
          <PanelRight className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
}
