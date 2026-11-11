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
} from 'lucide-react';
import { fetchVaults, createVault, addVaultAsset } from '../services/api';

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
      setVaults(res);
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
    <div className="p-8 space-y-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Vault Accounts</h1>
          <p className="text-sm text-slate-400">
            Segregated multi-asset custody vaults governed by independent MPC key references.
          </p>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium rounded-lg shadow-sm transition-colors flex items-center gap-2 self-start"
        >
          <Plus className="w-4 h-4" />
          <span>Create New Vault</span>
        </button>
      </div>

      {loading && vaults.length === 0 ? (
        <div className="flex items-center justify-center py-20 text-slate-400">
          <RefreshCw className="w-6 h-6 animate-spin mr-2" />
          Loading Vault Hierarchy...
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6">
          {vaults.map((vault) => (
            <div key={vault.id} className="bg-[#121824] border border-[#222F47] rounded-xl overflow-hidden shadow-sm">
              {/* Vault Card Header */}
              <div className="p-5 border-b border-[#222F47] flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#182133]/50">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-blue-600/10 border border-blue-500/20 flex items-center justify-center text-blue-400">
                    <Vault className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-base font-bold text-white">{vault.name}</h2>
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-[#222F47] text-slate-300">
                        {vault.vaultType}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 font-mono">ID: {vault.id}</div>
                  </div>
                </div>

                <button
                  onClick={() => {
                    setSelectedVaultId(vault.id);
                    setShowAddAssetModal(true);
                  }}
                  className="px-3 py-1.5 bg-[#182133] hover:bg-[#222F47] border border-[#222F47] text-slate-200 text-xs font-medium rounded-lg transition-colors flex items-center gap-1.5 self-start sm:self-auto"
                >
                  <Plus className="w-3.5 h-3.5 text-blue-400" />
                  <span>Add Asset Wallet</span>
                </button>
              </div>

              {/* Wallets Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#0B0F17]/60 text-slate-400 uppercase text-[10px] tracking-wider font-semibold">
                    <tr>
                      <th className="py-2.5 px-5">Asset</th>
                      <th className="py-2.5 px-5">Network / Chain</th>
                      <th className="py-2.5 px-5">Deposit Address</th>
                      <th className="py-2.5 px-5">Total Balance</th>
                      <th className="py-2.5 px-5">Available</th>
                      <th className="py-2.5 px-5">MPC Key Ref</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#222F47]/60 text-slate-200">
                    {vault.wallets?.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-6 text-center text-slate-500">
                          No asset wallets activated. Click "Add Asset Wallet" to initialize an MPC key pair.
                        </td>
                      </tr>
                    ) : (
                      vault.wallets?.map((wallet) => {
                        const addr = wallet.addresses?.[0]?.address || 'Pending Derivation';
                        return (
                          <tr key={wallet.id} className="hover:bg-[#182133]/40 transition-colors">
                            <td className="py-3 px-5 font-bold font-mono text-white flex items-center gap-2">
                              <span className="w-6 h-6 rounded-full bg-blue-500/20 text-blue-400 flex items-center justify-center text-[10px]">
                                {wallet.assetId.substring(0, 3)}
                              </span>
                              <span>{wallet.assetId}</span>
                            </td>
                            <td className="py-3 px-5 text-slate-300 font-mono text-[11px]">{wallet.chainKey}</td>
                            <td className="py-3 px-5">
                              <div className="flex items-center gap-2 font-mono text-slate-300">
                                <span>{addr.substring(0, 10)}...{addr.substring(addr.length - 8)}</span>
                                <button
                                  onClick={() => handleCopy(addr)}
                                  className="text-slate-500 hover:text-slate-300 transition-colors"
                                  title="Copy full address"
                                >
                                  {copiedAddress === addr ? (
                                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                                  ) : (
                                    <Copy className="w-3.5 h-3.5" />
                                  )}
                                </button>
                              </div>
                            </td>
                            <td className="py-3 px-5 font-mono text-white font-medium">
                              {wallet.balances?.total || '0'}
                            </td>
                            <td className="py-3 px-5 font-mono text-emerald-400">
                              {wallet.balances?.available || '0'}
                            </td>
                            <td className="py-3 px-5 font-mono text-slate-400 text-[11px]">
                              {wallet.keyReferenceId?.substring(0, 8)}...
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
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#121824] border border-[#222F47] rounded-xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <h3 className="text-lg font-bold text-white">Create Institutional Vault</h3>
            <p className="text-xs text-slate-400">
              Vaults isolate keys, transaction authorizations, and accounting ledgers.
            </p>

            <form onSubmit={handleCreateVault} className="space-y-4 pt-2">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Vault Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Cold Treasury Vault B"
                  value={newVaultName}
                  onChange={(e) => setNewVaultName(e.target.value)}
                  className="w-full bg-[#182133] border border-[#222F47] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500 font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Vault Classification</label>
                <select
                  value={newVaultType}
                  onChange={(e) => setNewVaultType(e.target.value)}
                  className="w-full bg-[#182133] border border-[#222F47] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500 font-mono"
                >
                  <option value="TREASURY">TREASURY (Cold Reserve)</option>
                  <option value="OPERATIONAL">OPERATIONAL (Hot Dispenser)</option>
                  <option value="CLIENT">CLIENT (Omnibus / Segregated)</option>
                  <option value="FEE_STATION">FEE_STATION (Gas Tank)</option>
                </select>
              </div>

              <div className="flex justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 bg-[#182133] hover:bg-[#222F47] text-slate-300 text-xs font-medium rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium rounded-lg shadow-sm"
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
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#121824] border border-[#222F47] rounded-xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <h3 className="text-lg font-bold text-white">Add Asset Wallet (MPC DKG)</h3>
            <p className="text-xs text-slate-400">
              Initializes a distributed key generation round with the external MPCIUM cluster.
            </p>

            <form onSubmit={handleAddAsset} className="space-y-4 pt-2">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Select Asset</label>
                <select
                  value={selectedAsset}
                  onChange={(e) => setSelectedAsset(e.target.value)}
                  className="w-full bg-[#182133] border border-[#222F47] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500 font-mono"
                >
                  <option value="ETH">ETH (Ethereum / Sepolia)</option>
                  <option value="BTC">BTC (Bitcoin / Testnet4)</option>
                  <option value="SOL">SOL (Solana / Devnet - Ed25519)</option>
                  <option value="USDT">USDT (Tether ERC20)</option>
                  <option value="USDC">USDC (USD Coin ERC20)</option>
                  <option value="MATIC">MATIC (Polygon Amoy)</option>
                </select>
              </div>

              <div className="p-3 bg-[#182133] border border-[#222F47] rounded-lg text-xs space-y-1 text-slate-400">
                <div className="flex justify-between">
                  <span>Cryptographic Curve:</span>
                  <span className="font-mono text-blue-400">{selectedAsset === 'SOL' ? 'Ed25519' : 'SECP256K1'}</span>
                </div>
                <div className="flex justify-between">
                  <span>Signing Threshold:</span>
                  <span className="font-mono text-slate-200">2-of-3 (MPCIUM)</span>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setShowAddAssetModal(false)}
                  className="px-4 py-2 bg-[#182133] hover:bg-[#222F47] text-slate-300 text-xs font-medium rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium rounded-lg shadow-sm"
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

