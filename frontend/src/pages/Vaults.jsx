/**
 * @file pages/Vaults.jsx
 * @description Institutional Vault Accounts Screen.
 * Uses clean line-based institutional design with high-contrast visible typography and zero black card styles.
 */

import React, { useState, useEffect } from 'react';
import {
  Vault,
  Plus,
  Coins,
  Copy,
  Check,
  Shield,
  Layers,
  RefreshCw,
  ExternalLink,
  Building2,
  KeyRound,
} from 'lucide-react';
import { fetchVaults, createVault, addVaultAsset } from '../services/api';

function formatBalance(amountStr, assetId = '') {
  if (!amountStr || amountStr === '0') return '0.00';
  try {
    const raw = BigInt(amountStr);
    if (raw === 0n) return '0.00';
    const sym = (assetId || '').toUpperCase();
    if (sym.includes('ETH') || sym.includes('BNB') || sym.includes('POL') || sym.includes('MATIC')) {
      const whole = raw / 1000000000000000000n;
      const frac = (raw % 1000000000000000000n).toString().padStart(18, '0').slice(0, 4);
      return `${whole}.${frac}`;
    }
    if (sym.includes('USDC') || sym.includes('USDT')) {
      const is18Decimals = raw > 1000000000000n;
      const divisor = is18Decimals ? 1000000000000000000n : 1000000n;
      const whole = raw / divisor;
      const frac = (raw % divisor).toString().padStart(is18Decimals ? 18 : 6, '0').slice(0, 2);
      return `${whole}.${frac}`;
    }
    if (sym.includes('BTC')) {
      const whole = raw / 100000000n;
      const frac = (raw % 100000000n).toString().padStart(8, '0').slice(0, 4);
      return `${whole}.${frac}`;
    }
    if (sym.includes('SOL')) {
      const whole = raw / 1000000000n;
      const frac = (raw % 1000000000n).toString().padStart(9, '0').slice(0, 4);
      return `${whole}.${frac}`;
    }
    if (sym.includes('TRX')) {
      const whole = raw / 1000000n;
      const frac = (raw % 1000000n).toString().padStart(6, '0').slice(0, 4);
      return `${whole}.${frac}`;
    }
    return amountStr;
  } catch {
    return amountStr;
  }
}

export function Vaults() {
  const [vaults, setVaults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [copiedAddress, setCopiedAddress] = useState(null);

  // Modal States
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showAddAssetModal, setShowAddAssetModal] = useState(false);
  const [selectedVaultId, setSelectedVaultId] = useState(null);

  // Form States
  const [newVaultName, setNewVaultName] = useState('');
  const [newVaultType, setNewVaultType] = useState('TREASURY');
  const [selectedAsset, setSelectedAsset] = useState('ETH');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadVaults = async () => {
    try {
      setLoading(true);
      const res = await fetchVaults();
      setVaults(Array.isArray(res) ? res : []);
    } catch (err) {
      console.error('Failed to load vaults:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadVaults();
  }, []);

  const handleCopy = (address) => {
    if (!address) return;
    navigator.clipboard.writeText(address);
    setCopiedAddress(address);
    setTimeout(() => setCopiedAddress(null), 2000);
  };

  const handleCreateVault = async (e) => {
    e.preventDefault();
    if (!newVaultName.trim()) return;
    try {
      setIsSubmitting(true);
      await createVault({
        name: newVaultName,
        vaultType: newVaultType,
      });
      setShowCreateModal(false);
      setNewVaultName('');
      await loadVaults();
    } catch (err) {
      alert(`Error creating vault: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddAsset = async (e) => {
    e.preventDefault();
    if (!selectedVaultId) return;
    try {
      setIsSubmitting(true);
      await addVaultAsset(selectedVaultId, selectedAsset);
      setShowAddAssetModal(false);
      await loadVaults();
    } catch (err) {
      alert(`Error adding asset wallet: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="p-8 space-y-6 max-w-7xl mx-auto select-none">
      {/* Top Header Row with High-Contrast Visible Heading */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#E5E7EB]">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#0F1E36] flex items-center gap-2.5">
            <Building2 className="w-6 h-6 text-blue-600" />
            <span>Vault Accounts</span>
          </h1>
          <p className="text-xs sm:text-sm text-[#64748B] mt-1">
            Segregated multi-asset custody vaults governed by independent 2-of-3 MPC key references.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={loadVaults}
            disabled={loading}
            className="p-2 border border-[#CBD5E1] rounded-lg text-slate-600 hover:text-blue-600 hover:border-blue-300 transition-colors bg-white disabled:opacity-50"
            title="Refresh Vault Accounts"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-blue-600' : ''}`} />
          </button>
          <button
            onClick={() => setShowCreateModal(true)}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg shadow-sm shadow-blue-600/20 transition-all flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Create New Vault</span>
          </button>
        </div>
      </div>

      {/* Loading State */}
      {loading && vaults.length === 0 ? (
        <div className="flex items-center justify-center py-20 text-[#64748B] bg-white rounded-xl border border-[#E5E7EB]">
          <RefreshCw className="w-5 h-5 animate-spin mr-2.5 text-blue-600" />
          <span className="text-xs font-mono">Loading Institutional Vault Hierarchy...</span>
        </div>
      ) : vaults.length === 0 ? (
        /* Empty State with Clean Light Border */
        <div className="bg-white border border-dashed border-[#CBD5E1] rounded-2xl p-14 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-blue-50 border border-blue-200 text-blue-600 flex items-center justify-center mx-auto shadow-inner">
            <Vault className="w-7 h-7" />
          </div>
          <h3 className="text-base font-bold text-[#0F1E36]">No Vault Accounts Created Yet</h3>
          <p className="text-xs text-[#64748B] max-w-md mx-auto leading-relaxed">
            Institutional vaults organize your segregated assets, MPC key references, and multi-chain wallets. Get started by creating your first sovereign custody vault.
          </p>
          <div className="pt-2">
            <button
              onClick={() => setShowCreateModal(true)}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg shadow-sm shadow-blue-600/20 transition-all inline-flex items-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Create Your First Vault</span>
            </button>
          </div>
        </div>
      ) : (
        /* Clean Line-Based Vault List (No Heavy Black Cards) */
        <div className="space-y-6">
          {vaults.map((vault) => (
            <div
              key={vault.id}
              className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden shadow-xs"
            >
              {/* Vault Header Line */}
              <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E5E7EB] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600 shrink-0">
                    <Vault className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2.5">
                      <h2 className="text-sm font-bold text-[#0F1E36]">{vault.name}</h2>
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-slate-200 text-slate-700">
                        {vault.vaultType}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#64748B] font-mono mt-0.5">
                      Vault ID: {vault.id}
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => {
                    setSelectedVaultId(vault.id);
                    setShowAddAssetModal(true);
                  }}
                  className="px-3 py-1.5 bg-white hover:bg-slate-50 border border-[#CBD5E1] text-[#0F1E36] hover:border-blue-400 hover:text-blue-600 text-xs font-semibold rounded-lg shadow-2xs transition-all flex items-center gap-1.5 self-start sm:self-auto cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 text-blue-600" />
                  <span>Add Asset Wallet</span>
                </button>
              </div>

              {/* Wallets Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#FAFAFA] border-b border-[#E5E7EB] text-[#64748B] uppercase text-[10px] tracking-wider font-semibold">
                    <tr>
                      <th className="py-2.5 px-6">Asset</th>
                      <th className="py-2.5 px-6">Network / Chain</th>
                      <th className="py-2.5 px-6">Deposit Address</th>
                      <th className="py-2.5 px-6">Total Balance</th>
                      <th className="py-2.5 px-6">Available</th>
                      <th className="py-2.5 px-6">MPC Key Ref</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9] text-[#0F1E36]">
                    {vault.wallets?.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-6 text-center text-[#64748B] text-xs">
                          No asset wallets activated in this vault. Click{' '}
                          <span className="font-semibold text-blue-600">"Add Asset Wallet"</span> to
                          initialize an MPC key pair.
                        </td>
                      </tr>
                    ) : (
                      vault.wallets?.map((wallet) => {
                        const addr = wallet.addresses?.[0]?.address || 'Pending Derivation';
                        return (
                          <tr key={wallet.id} className="hover:bg-[#F8FAFC] transition-colors">
                            {/* Asset */}
                            <td className="py-3 px-6 font-bold font-mono text-[#0F1E36]">
                              <div className="flex items-center gap-2">
                                <span className="w-6 h-6 rounded-md bg-blue-50 border border-blue-200 text-blue-600 flex items-center justify-center text-[10px] font-bold">
                                  {wallet.assetId.substring(0, 3)}
                                </span>
                                <span>{wallet.assetId}</span>
                              </div>
                            </td>

                            {/* Network */}
                            <td className="py-3 px-6">
                              <span className="font-mono text-slate-700 bg-slate-100 px-2 py-0.5 rounded text-[11px]">
                                {wallet.chainKey}
                              </span>
                            </td>

                            {/* Deposit Address */}
                            <td className="py-3 px-6 font-mono text-slate-600">
                              <div className="flex items-center gap-2">
                                <span>
                                  {addr && addr.length > 18
                                    ? `${addr.substring(0, 10)}...${addr.substring(addr.length - 8)}`
                                    : addr}
                                </span>
                                {addr && (
                                  <button
                                    onClick={() => handleCopy(addr)}
                                    className="text-slate-400 hover:text-blue-600 transition-colors"
                                    title="Copy full address"
                                  >
                                    {copiedAddress === addr ? (
                                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                                    ) : (
                                      <Copy className="w-3.5 h-3.5" />
                                    )}
                                  </button>
                                )}
                              </div>
                            </td>

                            {/* Total Balance */}
                            <td className="py-3 px-6 font-mono font-bold text-[#0F1E36]">
                              {formatBalance(wallet.balances?.total, wallet.assetId)}{' '}
                              <span className="font-normal text-slate-400 text-[11px]">{wallet.assetId}</span>
                            </td>

                            {/* Available Balance */}
                            <td className="py-3 px-6 font-mono text-emerald-600 font-semibold">
                              {formatBalance(wallet.balances?.available, wallet.assetId)}{' '}
                              <span className="font-normal text-slate-400 text-[11px]">{wallet.assetId}</span>
                            </td>

                            {/* MPC Key Ref */}
                            <td className="py-3 px-6 font-mono text-slate-400 text-[11px]">
                              {wallet.keyReferenceId ? `${wallet.keyReferenceId.substring(0, 8)}...` : '—'}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal: Create Vault */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#CBD5E1] rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <h3 className="text-base font-bold text-[#0F1E36]">Create Institutional Vault</h3>
            <p className="text-xs text-[#64748B]">
              Vaults isolate keys, transaction authorizations, and accounting ledgers across your institution.
            </p>

            <form onSubmit={handleCreateVault} className="space-y-4 pt-1">
              <div>
                <label className="block text-xs font-semibold text-[#0F1E36] mb-1.5">Vault Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Primary Treasury Vault"
                  value={newVaultName}
                  onChange={(e) => setNewVaultName(e.target.value)}
                  className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg px-3 py-2 text-xs text-[#0F1E36] focus:outline-hidden focus:border-blue-600 focus:bg-white transition-all font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0F1E36] mb-1.5">
                  Vault Classification
                </label>
                <select
                  value={newVaultType}
                  onChange={(e) => setNewVaultType(e.target.value)}
                  className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg px-3 py-2 text-xs text-[#0F1E36] focus:outline-hidden focus:border-blue-600 focus:bg-white transition-all font-mono"
                >
                  <option value="TREASURY">TREASURY (Cold Reserve)</option>
                  <option value="OPERATIONAL">OPERATIONAL (Hot Dispenser)</option>
                  <option value="CLIENT">CLIENT (Omnibus / Segregated)</option>
                  <option value="FEE_STATION">FEE_STATION (Gas Tank)</option>
                </select>
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-[#E5E7EB]">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg shadow-sm transition-all cursor-pointer"
                >
                  {isSubmitting ? 'Creating...' : 'Create Vault'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Add Asset Wallet */}
      {showAddAssetModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#CBD5E1] rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <h3 className="text-base font-bold text-[#0F1E36]">Add Asset Wallet (MPC DKG)</h3>
            <p className="text-xs text-[#64748B]">
              Initializes a distributed key generation round with the external MPCIUM cluster.
            </p>

            <form onSubmit={handleAddAsset} className="space-y-4 pt-1">
              <div>
                <label className="block text-xs font-semibold text-[#0F1E36] mb-1.5">Select Asset</label>
                <select
                  value={selectedAsset}
                  onChange={(e) => setSelectedAsset(e.target.value)}
                  className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg px-3 py-2 text-xs text-[#0F1E36] focus:outline-hidden focus:border-blue-600 focus:bg-white transition-all font-mono"
                >
                  <option value="ETH">ETH (Ethereum / Sepolia - SECP256K1)</option>
                  <option value="USDC">USDC (USD Coin - ERC-20 Sepolia)</option>
                  <option value="USDT">USDT (Tether USD - ERC-20 Sepolia)</option>
                  <option value="BNB">BNB (BNB Smart Chain - SECP256K1)</option>
                  <option value="BTC">BTC (Bitcoin / Testnet - P2WPKH Bech32)</option>
                  <option value="SOL">SOL (Solana / Devnet - Ed25519)</option>
                  <option value="TRX">TRX (TRON / Nile - Base58Check)</option>
                </select>
              </div>

              <div className="p-3 bg-[#F8FAFC] border border-[#E5E7EB] rounded-lg text-xs space-y-1.5 text-[#64748B]">
                <div className="flex justify-between">
                  <span>Cryptographic Curve:</span>
                  <span className="font-mono font-semibold text-blue-600">
                    {selectedAsset === 'SOL' ? 'Ed25519' : 'SECP256K1'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Signing Threshold:</span>
                  <span className="font-mono font-semibold text-slate-800">2-of-3 (MPCIUM)</span>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-[#E5E7EB]">
                <button
                  type="button"
                  onClick={() => setShowAddAssetModal(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg shadow-sm transition-all cursor-pointer"
                >
                  {isSubmitting ? 'Running MPC DKG...' : 'Provision Key & Wallet'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
