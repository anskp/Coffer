/**
 * @file components/QuickSearchModal.jsx
 * @description Quick Search (⌘K / Ctrl+K) modal dialog for Coffer Institutional Custody.
 * Allows quick keyboard-driven navigation across accounts, pages, settings sub-tabs, and vaults.
 */

import React, { useState, useEffect, useRef } from 'react';
import { Search } from 'lucide-react';
import { dataCache } from '../services/dataCache';

export function QuickSearchModal({ isOpen, onClose, onNavigate }) {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [isOpen]);

  const vaults = dataCache.getVaults() || [];

  const baseItems = [
    { title: 'Operator Profile & Security', sub: 'Signer credentials, 2FA Authenticator & Password', tab: 'profile', category: 'Profile' },
    { title: 'Accounts', sub: 'Segregated MPC custody vaults & balances', tab: 'accounts', category: 'Navigation' },
    { title: 'Assets', sub: 'Institutional portfolio assets & valuations', tab: 'assets', category: 'Navigation' },
    { title: 'NFTs', sub: 'Institutional custody non-fungible asset portfolio', tab: 'nfts', category: 'Navigation' },
    { title: 'Whitelisted addresses', sub: 'Approved external withdrawal destinations', tab: 'whitelisted', category: 'Navigation' },
    { title: 'Transaction history', sub: 'Real-time custody settlement log & approvals', tab: 'transactions', category: 'Navigation' },
    { title: 'Security (TAP Approval)', sub: 'Transaction Authorization Policy rules & thresholds', tab: 'security', category: 'Platform' },
    { title: 'Dev Hub', sub: 'REST API v2 credentials & IP allowlists', tab: 'developer', category: 'Platform' },
    { title: 'Connections', sub: 'Multi-party computation node cluster telemetry', tab: 'connections', category: 'Integrations' },
    { title: 'Financial apps', sub: 'Institutional DeFi integrations & adapters', tab: 'apps', category: 'Integrations' },
    { title: 'API Documentation', sub: 'Developer documentation portal (opens /docs)', tab: 'docs', category: 'Integrations' },
    { title: 'Users & Roles', sub: 'Manage workspace console operators & permissions', tab: 'settings', subTab: 'users', category: 'Settings' },
    { title: 'Quorum Policies', sub: 'Threshold signature policies & signer groups', tab: 'settings', subTab: 'quorums', category: 'Settings' },
    { title: 'Compliance & Travel Rule', sub: 'VASP verification & counterparty rules', tab: 'settings', subTab: 'compliance', category: 'Settings' },
    { title: 'Audit Log', sub: 'Cryptographic immutable activity ledger', tab: 'settings', subTab: 'audit-log', category: 'Settings' },
    { title: 'General & Notifications', sub: 'Workspace alert triggers & dispatch policies', tab: 'settings', subTab: 'general', category: 'Settings' },
  ];

  const vaultItems = vaults.map((v) => ({
    title: v.name || 'Vault',
    sub: `${v.vaultType || 'TREASURY'} • ${v.accounts?.length || 0} Wallets`,
    tab: 'accounts',
    category: 'Vault Accounts',
  }));

  const allItems = [...baseItems, ...vaultItems];

  const filteredItems = allItems.filter((item) => {
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return item.title.toLowerCase().includes(q) || item.sub.toLowerCase().includes(q) || item.category.toLowerCase().includes(q);
  });

  const handleSelect = (item) => {
    if (!item) return;
    if (item.tab === 'docs') {
      window.open('/docs', '_blank');
      onClose();
      return;
    }
    onNavigate(item.tab, item.subTab);
    onClose();
  };

  const handleKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % (filteredItems.length || 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + (filteredItems.length || 1)) % (filteredItems.length || 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filteredItems[selectedIndex]) {
        handleSelect(filteredItems[selectedIndex]);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] bg-black/35 backdrop-blur-[2px] p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[520px] rounded-2xl bg-white border border-[#E5E7EB] shadow-2xl overflow-hidden popover-animate"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[#EFEFEF]">
          <Search className="w-4 h-4 text-[#6B7280] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            placeholder="Jump to vault, security policy, settings, or user..."
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            onKeyDown={handleKeyDown}
            className="flex-1 text-[14px] text-[#111827] placeholder-[#9CA3AF] outline-none bg-transparent"
          />
          <kbd className="px-2 py-0.5 rounded bg-[#F4F5F7] text-[11px] font-mono text-[#6B7280]">ESC</kbd>
        </div>

        <div className="max-h-[320px] overflow-y-auto p-2 space-y-1">
          {filteredItems.length === 0 ? (
            <div className="py-8 text-center text-[13px] text-[#9CA3AF]">
              No matching destinations found for "{query}"
            </div>
          ) : (
            filteredItems.map((item, idx) => {
              const isSelected = idx === selectedIndex;
              return (
                <button
                  key={`${item.tab}-${item.subTab || ''}-${item.title}-${idx}`}
                  type="button"
                  onClick={() => handleSelect(item)}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  className={`w-full px-3.5 py-2.5 rounded-xl text-left flex items-center justify-between transition-colors cursor-pointer ${
                    isSelected ? 'bg-[#F4F5F7]' : 'hover:bg-[#F4F5F7]'
                  }`}
                >
                  <div className="min-w-0 pr-3">
                    <div className="text-[13px] font-semibold text-[#111827] truncate">{item.title}</div>
                    <div className="text-[11.5px] text-[#6B7280] truncate">{item.sub}</div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="px-2 py-0.5 rounded-md bg-[#ECEEF1] text-[10px] font-medium text-[#4B5563]">
                      {item.category}
                    </span>
                    <span className="text-[11px] font-medium text-[#8E95A2]">Jump</span>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

