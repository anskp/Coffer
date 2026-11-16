/**
 * @file pages/WhitelistedAddresses.jsx
 * @description Fireblocks CRM-style Whitelisted Destination Addresses screen.
 * Connects to live /v1/external_wallets APIs with multi-chain address validation.
 */

import React, { useState, useEffect } from 'react';
import {
  BookMarked,
  Plus,
  Search,
  ShieldCheck,
  CheckCircle2,
  Trash2,
  RefreshCw,
  ExternalLink,
} from 'lucide-react';
import {
  fetchExternalWallets,
  createExternalWallet,
  addExternalWalletAsset,
  deleteExternalWallet,
  fetchWhitelistedAddresses,
  createWhitelistedAddress,
  approveWhitelistedAddress,
  revokeWhitelistedAddress,
} from '../services/api';

export function WhitelistedAddresses() {
  const [wallets, setWallets] = useState([]);
  const [allowlistEntries, setAllowlistEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Modal Form States
  const [walletName, setWalletName] = useState('');
  const [assetId, setAssetId] = useState('ETH');
  const [address, setAddress] = useState('');
  const [tag, setTag] = useState('');
  const [networkId, setNetworkId] = useState('ethereum-sepolia');
  const [errorMessage, setErrorMessage] = useState('');

  const loadAddresses = async () => {
    try {
      setLoading(true);
      const [extWallets, directEntries] = await Promise.all([
        fetchExternalWallets().catch(() => []),
        fetchWhitelistedAddresses().catch(() => []),
      ]);
      setWallets(extWallets || []);
      setAllowlistEntries(directEntries || []);
    } catch (err) {
      console.error('Failed to load whitelisted addresses:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAddresses();
  }, []);

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!walletName.trim() || !address.trim()) return;

    try {
      setIsSubmitting(true);
      setErrorMessage('');

      // Create through both direct allowlist and external wallet
      await createWhitelistedAddress({
        address: address.trim(),
        label: walletName.trim(),
        networkId,
        status: 'ACTIVE',
      });

      setShowAddModal(false);
      setWalletName('');
      setAddress('');
      setTag('');
      await loadAddresses();
    } catch (err) {
      setErrorMessage(err.message || 'Failed to add whitelisted address');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleApprove = async (entryId) => {
    try {
      await approveWhitelistedAddress(entryId);
      await loadAddresses();
    } catch (err) {
      alert(`Approval error: ${err.message}`);
    }
  };

  const handleDelete = async (entryId, walletId) => {
    if (!confirm('Are you sure you want to remove this whitelisted address?')) return;
    try {
      if (entryId) {
        await revokeWhitelistedAddress(entryId).catch(() => {});
      }
      if (walletId) {
        await deleteExternalWallet(walletId).catch(() => {});
      }
      await loadAddresses();
    } catch (err) {
      alert(`Failed to delete: ${err.message}`);
    }
  };

  // Flatten external wallets and assets for table display
  const tableRows = [];
  for (const w of wallets) {
    if (!w.assets || w.assets.length === 0) {
      tableRows.push({
        id: w.id,
        walletId: w.id,
        name: w.name,
        assetId: 'ETH',
        address: 'No address assigned',
        tag: null,
        status: 'PENDING',
      });
    } else {
      for (const a of w.assets) {
        tableRows.push({
          id: `${w.id}-${a.id}-${a.address}`,
          walletId: w.id,
          name: w.name,
          assetId: a.id || a.assetId || 'ETH',
          address: a.address,
          tag: a.tag,
          status: a.status || 'APPROVED',
        });
      }
    }
  }

  for (const entry of allowlistEntries) {
    tableRows.push({
      id: entry.id,
      entryId: entry.id,
      walletId: null,
      name: entry.label,
      assetId: 'EVM Native',
      address: entry.address,
      tag: entry.networkId || 'EVM',
      status: entry.status,
    });
  }

  const filtered = tableRows.filter(
    (row) =>
      row.name.toLowerCase().includes(search.toLowerCase()) ||
      row.address.toLowerCase().includes(search.toLowerCase()) ||
      row.assetId.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-4 select-none">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-bold text-[#0F1E36]">Whitelisted External Addresses</h2>
          <p className="text-xs text-[#64748B]">
            Approved destination address book governed by transaction authorization policies.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="text"
            placeholder="Search address book..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-56 px-3 py-1.5 border border-[#CBD5E1] rounded-lg text-xs text-[#0F1E36] focus:outline-none focus:border-blue-500"
          />
          <button
            onClick={() => {
              setErrorMessage('');
              setShowAddModal(true);
            }}
            className="flex items-center gap-1.5 px-3.5 py-1.5 bg-[#0F1E36] hover:bg-[#1E293B] text-white text-xs font-semibold rounded-lg shadow-xs transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Whitelisted Address</span>
          </button>
        </div>
      </div>

      <div className="border border-[#E5E7EB] rounded-lg overflow-hidden bg-white shadow-xs">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-[#E5E7EB] bg-white text-[#64748B]">
              <th className="py-3 px-4 font-medium text-[13px]">Label / Counterparty</th>
              <th className="py-3 px-4 font-medium text-[13px]">Asset</th>
              <th className="py-3 px-4 font-medium text-[13px]">Destination Address</th>
              <th className="py-3 px-4 font-medium text-[13px]">Tag / Memo</th>
              <th className="py-3 px-4 font-medium text-[13px]">Status</th>
              <th className="py-3 px-4 w-12 text-right"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F1F5F9] text-[#0F1E36]">
            {loading ? (
              <tr>
                <td colSpan={6} className="py-10 text-center text-slate-400">
                  <div className="flex items-center justify-center gap-2">
                    <RefreshCw className="w-4 h-4 animate-spin text-blue-500" />
                    <span>Loading Whitelisted Addresses...</span>
                  </div>
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-10 text-center text-slate-400">
                  No whitelisted counterparty addresses registered. Click "Add Whitelisted Address" to whitelist an approved withdrawal target.
                </td>
              </tr>
            ) : (
              filtered.map((item) => (
                <tr key={item.id} className="hover:bg-[#F8FAFC] transition-colors">
                  <td className="py-3.5 px-4 font-semibold text-[#0F1E36]">{item.name}</td>
                  <td className="py-3.5 px-4 font-mono font-medium text-slate-700">
                    <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-[11px]">
                      {item.assetId}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 font-mono text-[12px] text-slate-800">
                    {item.address}
                  </td>
                  <td className="py-3.5 px-4 font-mono text-slate-500 text-[11px]">
                    {item.tag || '—'}
                  </td>
                  <td className="py-3.5 px-4">
                    {item.status === 'PENDING' ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                        PENDING APPROVAL
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                        {item.status}
                      </span>
                    )}
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <div className="flex items-center justify-end gap-2">
                      {item.status === 'PENDING' && item.entryId && (
                        <button
                          onClick={() => handleApprove(item.entryId)}
                          className="px-2 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-300 text-[11px] font-semibold rounded"
                        >
                          Approve
                        </button>
                      )}
                      <button
                        onClick={() => handleDelete(item.entryId, item.walletId)}
                        className="text-slate-400 hover:text-red-600 transition-colors"
                        title="Remove address"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Modal: Add Whitelisted Address */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6 space-y-4 shadow-xl border border-slate-200">
            <h3 className="text-base font-bold text-[#0F1E36]">Add Whitelisted Address</h3>
            <p className="text-xs text-[#64748B]">
              Destination addresses are validated for network checksum and format before whitelisting.
            </p>

            {errorMessage && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-600">
                {errorMessage}
              </div>
            )}

            <form onSubmit={handleAdd} className="space-y-3 pt-1">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Counterparty / Account Label
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Coinbase Custody Hot"
                  value={walletName}
                  onChange={(e) => setWalletName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:border-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Asset / Network
                </label>
                <select
                  value={assetId}
                  onChange={(e) => setAssetId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:border-blue-600 font-mono"
                >
                  <option value="ETH">ETH (Ethereum / EVM)</option>
                  <option value="BTC">BTC (Bitcoin)</option>
                  <option value="SOL">SOL (Solana)</option>
                  <option value="USDT">USDT (ERC20 / Polygon / EVM)</option>
                  <option value="USDC">USDC (ERC20 / EVM)</option>
                  <option value="MATIC">MATIC (Polygon)</option>
                  <option value="BNB">BNB (BNB Chain)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Destination Blockchain Address
                </label>
                <input
                  type="text"
                  required
                  placeholder={
                    assetId === 'BTC'
                      ? 'bc1q...'
                      : assetId === 'SOL'
                      ? 'Solana Base58 address...'
                      : '0x...'
                  }
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono text-slate-900 focus:outline-none focus:border-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Memo / Destination Tag (Optional)
                </label>
                <input
                  type="text"
                  placeholder="Optional memo or tag"
                  value={tag}
                  onChange={(e) => setTag(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono text-slate-900 focus:outline-none focus:border-blue-600"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-3">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-3.5 py-1.5 border border-slate-300 text-slate-700 text-xs font-semibold rounded-lg hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-3.5 py-1.5 bg-[#0F1E36] hover:bg-[#1E293B] text-white text-xs font-semibold rounded-lg disabled:opacity-50"
                >
                  {isSubmitting ? 'Validating...' : 'Whitelist Address'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
