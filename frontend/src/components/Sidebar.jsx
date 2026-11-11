import React from 'react';
import {
  LayoutDashboard,
  Wallet,
  ArrowLeftRight,
  ShieldAlert,
  Cpu,
  FileCheck2,
  Settings,
  Shield,
} from 'lucide-react';

export function Sidebar({ currentTab, setCurrentTab, pendingApprovalsCount = 0 }) {
  const menuItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'vaults', label: 'Vault Accounts', icon: Wallet },
    { id: 'transfers', label: 'Transfers', icon: ArrowLeftRight },
    {
      id: 'approvals',
      label: 'TAP Approvals',
      icon: ShieldAlert,
      badge: pendingApprovalsCount > 0 ? pendingApprovalsCount : null,
    },
    { id: 'mpc', label: 'MPC Cluster', icon: Cpu },
    { id: 'audits', label: 'Audit Trail', icon: FileCheck2 },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  return (
    <aside className="w-64 bg-[#121824] border-r border-[#222F47] flex flex-col justify-between h-screen select-none">
      <div>
        {/* Brand Header */}
        <div className="h-16 flex items-center px-6 border-b border-[#222F47] gap-3">
          <div className="w-9 h-9 rounded-lg bg-blue-600/20 border border-blue-500/40 flex items-center justify-center text-blue-400">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <div className="font-bold text-lg tracking-wider text-white">COFFER</div>
            <div className="text-[10px] text-blue-400 font-mono tracking-widest uppercase">Self-Hosted Custody</div>
          </div>
        </div>

        {/* Navigation */}
        <nav className="p-3 space-y-1.5">
          {menuItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setCurrentTab(item.id)}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-blue-600/20 text-blue-400 border border-blue-500/30 shadow-sm'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-[#182133]'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Icon className={`w-4 h-4 ${isActive ? 'text-blue-400' : 'text-slate-400'}`} />
                  <span>{item.label}</span>
                </div>
                {item.badge && (
                  <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Cluster Footer Badge */}
      <div className="p-4 border-t border-[#222F47] bg-[#0B0F17]/50">
        <div className="flex items-center justify-between text-xs">
          <span className="text-slate-400 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
            MPC Quorum 2/3
          </span>
          <span className="font-mono text-emerald-400">ONLINE</span>
        </div>
        <div className="text-[11px] text-slate-500 mt-1 font-mono">MPCIUM v0.5.0 • Badger KV</div>
      </div>
    </aside>
  );
}

