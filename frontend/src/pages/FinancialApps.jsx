/**
 * @file pages/FinancialApps.jsx
 * @description Institutional Financial Applications & DeFi Gateway.
 * Matches Coffer institutional UI style:
 *  - Header with live institutional gateway badge
 *  - Summary metric cards with hairline borders (#EFEFEF)
 *  - Categorized grid with live connection states, daily volume limits, and vault assignments
 *  - Interactive Connect Integration modal dialog
 */

import React, { useState } from 'react';
import {
  Activity,
  Layers,
  ArrowUpRight,
  ShieldCheck,
  CheckCircle2,
  Lock,
  Plus,
  Search,
  ExternalLink,
  Coins,
  Building2,
  Zap,
  Sliders,
  X,
  RefreshCw,
  SlidersHorizontal,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function FinancialApps({ onTransferClick }) {
  const { activeWorkspace } = useAuth();
  const [filterCategory, setFilterCategory] = useState('ALL'); // 'ALL' | 'STAKING' | 'LIQUIDITY' | 'SETTLEMENT' | 'LENDING'
  const [searchQuery, setSearchQuery] = useState('');
  const [showConnectModal, setShowConnectModal] = useState(false);
  const [toastMsg, setToastMsg] = useState('');

  // Form State for Connect Modal
  const [selectedAppKey, setSelectedAppKey] = useState('aave');
  const [selectedVaultName, setSelectedVaultName] = useState('Main Omnibus Vault');
  const [dailyLimit, setDailyLimit] = useState('1000000');
  const [submitting, setSubmitting] = useState(false);

  const [apps, setApps] = useState([
    {
      id: 'app-1',
      name: 'Aave Institutional V3',
      category: 'LENDING',
      network: 'Ethereum Sepolia • Arbitrum',
      description: 'Segregated institutional liquidity pools with permissioned counterparty verification.',
      dailyCap: '$5,000,000.00',
      connectedVault: 'Main Omnibus Vault',
      quorumRule: '3-of-5 Signers',
      status: 'Active',
      color: 'from-purple-500 to-indigo-600',
    },
    {
      id: 'app-2',
      name: 'Kiln Enterprise Staking',
      category: 'STAKING',
      network: 'Ethereum Sepolia • Solana',
      description: 'Native non-custodial validator orchestration with automatic reward auto-compounding.',
      dailyCap: '$10,000,000.00',
      connectedVault: 'USDC Treasury Operations',
      quorumRule: '2-of-3 Signers',
      status: 'Active',
      color: 'from-amber-500 to-orange-600',
    },
    {
      id: 'app-3',
      name: 'Uniswap V3 Institutional Pool',
      category: 'LIQUIDITY',
      network: 'Ethereum Sepolia',
      description: 'Automated concentrated liquidity provisioning with algorithmic slippage limits.',
      dailyCap: '$2,500,000.00',
      connectedVault: 'Main Omnibus Vault',
      quorumRule: '3-of-5 Signers',
      status: 'Active',
      color: 'from-pink-500 to-rose-600',
    },
    {
      id: 'app-4',
      name: 'Anchorage Digital OTC Desk',
      category: 'SETTLEMENT',
      network: 'Multi-Chain (Bilateral)',
      description: 'Direct gross settlement channel for bilateral institutional OTC execution.',
      dailyCap: '$25,000,000.00',
      connectedVault: 'Cold Reserve Custody',
      quorumRule: '4-of-5 HSM',
      status: 'Active',
      color: 'from-blue-600 to-cyan-600',
    },
    {
      id: 'app-5',
      name: 'Circle Mint & CCTP Hub',
      category: 'SETTLEMENT',
      network: 'Ethereum • Arbitrum • Solana',
      description: 'Direct wire-to-USDC treasury minting and native Cross-Chain Transfer Protocol.',
      dailyCap: '$15,000,000.00',
      connectedVault: 'USDC Treasury Operations',
      quorumRule: '2-of-3 Signers',
      status: 'Active',
      color: 'from-emerald-500 to-teal-600',
    },
    {
      id: 'app-6',
      name: 'Lido Institutional Liquid Staking',
      category: 'STAKING',
      network: 'Ethereum Sepolia',
      description: 'Enterprise stETH minting with dual-control governance and unbonding queue integration.',
      dailyCap: '$8,000,000.00',
      connectedVault: 'Main Omnibus Vault',
      quorumRule: '3-of-5 Signers',
      status: 'Active',
      color: 'from-cyan-500 to-blue-500',
    },
  ]);

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 3000);
  };

  const handleConnectApp = (e) => {
    e.preventDefault();
    setSubmitting(true);
    setTimeout(() => {
      showToast('Institutional financial application connected successfully');
      setSubmitting(false);
      setShowConnectModal(false);
    }, 600);
  };

  const filteredApps = apps.filter((app) => {
    const matchesCategory = filterCategory === 'ALL' || app.category === filterCategory;
    const matchesSearch =
      !searchQuery.trim() ||
      app.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      app.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      app.connectedVault.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  return (
    <div className="p-6 sm:p-8 max-w-7xl mx-auto space-y-6">
      {/* Header Row */}
      <div className="pb-5 border-b border-[#EFEFEF] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-[22px] font-bold tracking-[-0.02em] text-[#111827]">
              Financial Applications
            </h1>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11.5px] font-semibold">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Institutional DeFi Gateway
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-[#F4F5F7] text-[11px] font-mono font-semibold text-[#374151]">
              {apps.length} Connected Protocols
            </span>
          </div>
          <p className="text-[13px] text-[#6B7280] mt-1">
            Authorized liquidity hubs, staking connectors, institutional yield venues, and OTC settlement desks.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setShowConnectModal(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#111827] hover:bg-[#1F2937] text-white text-[13px] font-semibold transition cursor-pointer shadow-2xs"
          >
            <Plus className="w-4 h-4" />
            <span>Connect Protocol</span>
          </button>
        </div>
      </div>

      {/* Toast Feedback */}
      {toastMsg && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-[13px] flex items-center gap-2 animate-fadeIn">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Metric Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-5 rounded-2xl border border-[#EFEFEF] bg-white shadow-2xs space-y-1">
          <div className="text-[12px] font-medium text-[#6B7280]">24h Settled DeFi Volume</div>
          <div className="text-[21px] font-bold text-[#111827] tabular-nums">$14,820,000.00</div>
          <div className="text-[12px] text-[#8E95A2]">Across Aave, Uniswap, and OTC Desks</div>
        </div>

        <div className="p-5 rounded-2xl border border-[#EFEFEF] bg-white shadow-2xs space-y-1">
          <div className="text-[12px] font-medium text-[#6B7280]">Total Delegated Staking</div>
          <div className="text-[21px] font-bold text-emerald-700 tabular-nums">$28,450,200.00</div>
          <div className="text-[12px] text-[#8E95A2]">Active non-custodial validator stake</div>
        </div>

        <div className="p-5 rounded-2xl border border-[#EFEFEF] bg-white shadow-2xs space-y-1">
          <div className="text-[12px] font-medium text-[#6B7280]">Governance Policy</div>
          <div className="text-[21px] font-bold text-[#111827]">Hardware TAP Enforced</div>
          <div className="text-[12px] text-[#8E95A2]">All outbound contract calls require MPC quorum</div>
        </div>
      </div>

      {/* Toolbar: Category Filters + Search Input */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          {[
            { id: 'ALL', label: 'All Protocols' },
            { id: 'STAKING', label: 'Staking' },
            { id: 'LIQUIDITY', label: 'Liquidity Pools' },
            { id: 'SETTLEMENT', label: 'OTC Settlement' },
            { id: 'LENDING', label: 'Lending & Credit' },
          ].map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setFilterCategory(cat.id)}
              className={`px-3.5 py-1.5 rounded-full text-[12.5px] font-semibold transition cursor-pointer whitespace-nowrap ${
                filterCategory === cat.id
                  ? 'bg-[#111827] text-white shadow-2xs'
                  : 'border border-[#E5E7EB] hover:bg-[#F4F5F7] text-[#6B7280]'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search financial applications..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-white border border-[#EFEFEF] rounded-xl text-[13px] text-[#111827] focus:outline-hidden focus:border-gray-400 transition"
          />
        </div>
      </div>

      {/* Applications Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredApps.map((app) => (
          <div
            key={app.id}
            className="p-6 rounded-2xl border border-[#EFEFEF] bg-white shadow-2xs flex flex-col justify-between space-y-5 hover:border-gray-300 transition-colors"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="px-2.5 py-0.5 rounded-full bg-[#F4F5F7] text-[10.5px] font-semibold font-mono text-[#374151]">
                  {app.category}
                </span>
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-semibold">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  {app.status}
                </span>
              </div>

              <div>
                <h3 className="text-[16px] font-bold text-[#111827]">{app.name}</h3>
                <div className="text-[11.5px] text-[#6B7280] font-mono mt-0.5">{app.network}</div>
              </div>

              <p className="text-[12.5px] text-[#6B7280] leading-relaxed">{app.description}</p>
            </div>

            <div className="space-y-3 pt-3 border-t border-[#EFEFEF]">
              <div className="text-[12px] space-y-1.5">
                <div className="flex justify-between text-[#6B7280]">
                  <span>Connected Vault:</span>
                  <span className="font-semibold text-[#111827]">{app.connectedVault}</span>
                </div>
                <div className="flex justify-between text-[#6B7280]">
                  <span>Daily Cap:</span>
                  <span className="font-mono font-semibold text-[#111827]">{app.dailyCap}</span>
                </div>
                <div className="flex justify-between text-[#6B7280]">
                  <span>Signer Quorum:</span>
                  <span className="text-emerald-700 font-semibold">{app.quorumRule}</span>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => showToast(`Configuring policy rules for ${app.name}`)}
                  className="flex-1 py-2 px-3 rounded-full border border-[#E5E7EB] hover:bg-[#F4F5F7] text-[#111827] text-[12.5px] font-semibold transition cursor-pointer text-center"
                >
                  Configure
                </button>
                <button
                  type="button"
                  onClick={onTransferClick}
                  className="py-2 px-3 rounded-full bg-[#111827] hover:bg-[#1F2937] text-white text-[12.5px] font-semibold transition cursor-pointer flex items-center justify-center gap-1"
                >
                  <span>Deposit</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Connect Protocol Modal Dialog */}
      {showConnectModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4"
          onClick={() => setShowConnectModal(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white border border-[#EFEFEF] shadow-2xl overflow-hidden popover-animate"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#EFEFEF]">
              <h3 className="text-[16px] font-bold text-[#111827]">Connect Financial Protocol</h3>
              <button
                type="button"
                onClick={() => setShowConnectModal(false)}
                className="p-1 rounded-lg text-gray-400 hover:text-[#111827] hover:bg-[#F4F5F7] transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConnectApp} className="p-6 space-y-4 text-[13px]">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-1.5">
                  Protocol Venue
                </label>
                <select
                  value={selectedAppKey}
                  onChange={(e) => setSelectedAppKey(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#EFEFEF] bg-white text-[#111827] font-semibold focus:outline-hidden focus:border-gray-400 cursor-pointer"
                >
                  <option value="aave">Aave Institutional V3 (Prime Liquidity)</option>
                  <option value="kiln">Kiln Enterprise Staking (Validators)</option>
                  <option value="uniswap">Uniswap V3 Institutional Pool</option>
                  <option value="morpho">Morpho Blue Institutional Vaults</option>
                  <option value="circle">Circle CCTP Native Treasury</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-1.5">
                  Designated Custody Vault
                </label>
                <select
                  value={selectedVaultName}
                  onChange={(e) => setSelectedVaultName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#EFEFEF] bg-white text-[#111827] font-semibold focus:outline-hidden focus:border-gray-400 cursor-pointer"
                >
                  <option value="Main Omnibus Vault">Main Omnibus Vault (TREASURY)</option>
                  <option value="USDC Treasury Operations">USDC Treasury Operations</option>
                  <option value="Cold Reserve Custody">Cold Reserve Custody</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-1.5">
                  Daily Outbound Settlement Limit (USD)
                </label>
                <input
                  type="number"
                  value={dailyLimit}
                  onChange={(e) => setDailyLimit(e.target.value)}
                  placeholder="1000000"
                  className="w-full px-3.5 py-2 rounded-xl border border-[#EFEFEF] text-[#111827] font-mono focus:outline-hidden focus:border-gray-400"
                />
              </div>

              <div className="p-3 bg-[#F8FAFC] border border-[#EFEFEF] rounded-xl text-[12px] space-y-1">
                <span className="text-[#6B7280] block font-medium">Automatic Policy Guard:</span>
                <span className="text-[#111827] font-semibold block">
                  Transactions above limit automatically trigger 3-of-5 TAP Quorum approval.
                </span>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#EFEFEF]">
                <button
                  type="button"
                  onClick={() => setShowConnectModal(false)}
                  className="px-4 py-2 rounded-full border border-[#E5E7EB] text-[#6B7280] hover:bg-[#F4F5F7] text-[13px] font-semibold transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-full bg-[#111827] hover:bg-[#1F2937] text-white text-[13px] font-semibold transition cursor-pointer disabled:opacity-50"
                >
                  {submitting ? 'Connecting...' : 'Authorize Integration'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

