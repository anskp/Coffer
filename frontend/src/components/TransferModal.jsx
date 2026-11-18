/**
 * @file components/TransferModal.jsx
 * @description Institutional Fireblocks-style Transfer Wizard modal.
 * Fully responsive layout with sticky header and footer, scrollable form body,
 * and high-contrast institutional styling matching the Coffer theme.
 * Supports sending via Internal Vault and External Wallet Address.
 */

import React, { useState, useEffect } from 'react';
import {
  X,
  ArrowRight,
  ShieldCheck,
  AlertCircle,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Building2,
  Wallet,
  Copy,
  Check,
} from 'lucide-react';
import { fetchVaults, createTransfer } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { formatBalance } from '../utils/formatters';

export function TransferModal({ isOpen, onClose, onTransferSuccess }) {
  const { selectedNetwork, supportedNetworks = [] } = useAuth();
  const [vaults, setVaults] = useState([]);
  const [loadingVaults, setLoadingVaults] = useState(false);
  const [sourceVaultId, setSourceVaultId] = useState('');
  const [modalNetwork, setModalNetwork] = useState(selectedNetwork || 'ethereum-sepolia');
  const [selectedAsset, setSelectedAsset] = useState('ETH');

  // Destination Options: 'VAULT' (Internal Vault) vs 'ADDRESS' (Wallet Address)
  const [destinationType, setDestinationType] = useState('VAULT');
  const [targetVaultId, setTargetVaultId] = useState('');
  const [destinationAddress, setDestinationAddress] = useState('');

  const [amount, setAmount] = useState('');
  const [feeLevel, setFeeLevel] = useState('MEDIUM');
  const [note, setNote] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successResult, setSuccessResult] = useState(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setModalNetwork(selectedNetwork || 'ethereum-sepolia');
      loadVaultsList();
      setError('');
      setSuccessResult(null);
    }
  }, [isOpen, selectedNetwork]);

  const activeNet = supportedNetworks.find((n) => n.code === modalNetwork) || {
    name: 'Ethereum Sepolia',
    env: 'TESTNET',
    code: 'ethereum-sepolia',
    symbol: 'ETH',
  };

  const isMainnet = activeNet.env === 'MAINNET';

  const loadVaultsList = async () => {
    try {
      setLoadingVaults(true);
      const res = await fetchVaults();
      const list = res || [];
      setVaults(list);
      if (list.length > 0) {
        setSourceVaultId(list[0].id);
        if (list.length > 1) {
          setTargetVaultId(list[1].id);
        } else {
          setDestinationType('ADDRESS');
        }
      }
    } catch (err) {
      console.error('Failed to load vaults:', err);
    } finally {
      setLoadingVaults(false);
    }
  };

  // Only allow sending to other vaults of the current user's organization
  const targetVaults = vaults.filter((v) => v.id !== sourceVaultId);

  // Automatically update targetVaultId if it collides with sourceVaultId
  useEffect(() => {
    if (targetVaults.length > 0) {
      if (!targetVaultId || targetVaultId === sourceVaultId) {
        setTargetVaultId(targetVaults[0].id);
      }
    } else {
      setDestinationType('ADDRESS');
    }
  }, [sourceVaultId, vaults]);

  const selectedVault = vaults.find((v) => v.id === sourceVaultId);
  const selectedWallet = selectedVault?.wallets?.find((w) => w.assetId === selectedAsset);
  const rawBalance =
    selectedWallet?.balances?.available ||
    selectedWallet?.balance ||
    '0';
  const availableBalance = formatBalance(rawBalance, selectedAsset);

  // Resolve target vault's deposit address for selected asset
  const targetVault = targetVaults.find((v) => v.id === targetVaultId);
  const isEvmAsset = selectedAsset === 'ETH' || selectedAsset === 'USDC' || selectedAsset === 'USDT';

  const targetWallet =
    targetVault?.wallets?.find((w) => w.assetId === selectedAsset) ||
    (isEvmAsset
      ? targetVault?.wallets?.find(
          (w) =>
            w.chainKey?.includes('sepolia') ||
            w.chainKey?.includes('ethereum') ||
            w.assetId === 'ETH'
        )
      : null);

  const resolvedTargetAddress = targetWallet?.addresses?.[0]?.address || '';

  const handleCopy = (text) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();

    let finalDestAddress = destinationAddress.trim();
    if (destinationType === 'VAULT') {
      if (!resolvedTargetAddress) {
        setError(`Target vault "${targetVault?.name}" has no deposit address for ${selectedAsset}`);
        return;
      }
      finalDestAddress = resolvedTargetAddress;
    }

    if (!finalDestAddress) {
      setError('Destination address or vault is required');
      return;
    }

    if (!amount || Number(amount) <= 0) {
      setError('Please specify a valid transfer amount');
      return;
    }

    try {
      setSubmitting(true);
      setError('');
      const res = await createTransfer({
        sourceVaultId,
        vaultAccountId: sourceVaultId,
        destinationVaultId: destinationType === 'VAULT' ? targetVaultId : undefined,
        destinationType: destinationType === 'VAULT' ? 'VAULT_ACCOUNT' : 'ONE_TIME_ADDRESS',
        destinationAddress: finalDestAddress,
        assetId: selectedAsset,
        amount: String(amount).trim(),
        feeLevel,
        note: note.trim() || undefined,
      });

      setSuccessResult({
        ...res,
        resolvedDestAddress: finalDestAddress,
        destVaultName: destinationType === 'VAULT' ? targetVault?.name : null,
      });

      if (onTransferSuccess) onTransferSuccess(res);
    } catch (err) {
      setError(err.message || 'Failed to submit transfer request');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="bg-white rounded-2xl shadow-2xl border border-[#EFEFEF] w-full max-w-lg max-h-[92vh] sm:max-h-[88vh] flex flex-col overflow-hidden my-auto animate-fadeIn"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sticky Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-[#EFEFEF] flex items-center justify-between bg-white shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#111827] text-white flex items-center justify-center font-bold text-sm shadow-xs">
              ⇄
            </div>
            <div>
              <h2 className="text-[16px] font-bold text-[#111827]">New Transfer</h2>
              <p className="text-[11.5px] text-gray-500">Initiate sovereign MPC asset transfer</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-gray-400 hover:text-[#111827] hover:bg-[#F4F5F7] transition cursor-pointer"
            aria-label="Close transfer modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Success Screen */}
        {successResult ? (
          <div className="p-6 text-center space-y-4 overflow-y-auto">
            <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-[16px] font-bold text-[#111827]">Transfer Request Submitted</h3>
              <p className="text-[12px] text-gray-500 mt-1">
                Transaction ID: <span className="font-mono text-[#111827] font-semibold">{successResult.id || successResult.txId || 'TX-CONFIRMED'}</span>
              </p>
            </div>
            <div className="bg-[#F8FAFC] border border-[#EFEFEF] rounded-xl p-3.5 text-[12px] text-left space-y-2">
              <div className="flex justify-between">
                <span className="text-gray-500">Status:</span>
                <span className="font-semibold text-emerald-600">
                  {successResult.status === 'PENDING_APPROVAL' ? 'PENDING_APPROVAL' : 'QUEUED (SIGNED)'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Amount:</span>
                <span className="font-semibold text-[#111827]">{amount} {selectedAsset}</span>
              </div>
              {successResult.destVaultName && (
                <div className="flex justify-between">
                  <span className="text-gray-500">Target Vault:</span>
                  <span className="font-semibold text-blue-600 flex items-center gap-1">
                    <Building2 className="w-3.5 h-3.5" />
                    {successResult.destVaultName} (Internal)
                  </span>
                </div>
              )}
              <div className="flex justify-between items-center gap-2">
                <span className="text-gray-500 shrink-0">Destination:</span>
                <span className="font-mono text-[#111827] text-[11px] truncate max-w-[240px]">
                  {successResult.resolvedDestAddress || destinationAddress}
                </span>
              </div>
            </div>
            <button
              onClick={onClose}
              className="w-full py-2.5 bg-[#111827] hover:bg-black text-white text-[13px] font-semibold rounded-xl transition cursor-pointer"
            >
              Done
            </button>
          </div>
        ) : (
          /* Transfer Form with Scrollable Content Body and Sticky Footer */
          <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0 overflow-hidden">
            {/* Scrollable Form Body */}
            <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-4 space-y-4 text-xs">
              {error && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 flex items-center gap-2 text-[12px]">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {/* Target Network */}
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-1.5">
                  Target Blockchain Network
                </label>
                <select
                  value={modalNetwork}
                  onChange={(e) => {
                    setModalNetwork(e.target.value);
                    const net = supportedNetworks.find((n) => n.code === e.target.value);
                    if (net) setSelectedAsset(net.symbol);
                  }}
                  className="w-full px-3.5 py-2 text-[13px] border border-[#EFEFEF] rounded-xl bg-white text-[#111827] font-semibold focus:outline-hidden focus:border-gray-400 transition cursor-pointer"
                >
                  {supportedNetworks.map((n) => (
                    <option key={n.code} value={n.code}>
                      {n.name} [{n.env}] (Chain ID: {n.chainId})
                    </option>
                  ))}
                </select>
              </div>

              {isMainnet && (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-800 text-[11px] flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" />
                  <span>
                    <strong>Part 3 Guardrail:</strong> Mainnet threshold signing is disabled. Select Ethereum Sepolia or BNB Testnet to execute live MPC transfers.
                  </span>
                </div>
              )}

              {/* Source Vault */}
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-1.5">
                  Source Vault Account
                </label>
                {loadingVaults ? (
                  <div className="py-2 text-gray-400">Loading vaults...</div>
                ) : (
                  <select
                    value={sourceVaultId}
                    onChange={(e) => setSourceVaultId(e.target.value)}
                    className="w-full px-3.5 py-2 text-[13px] border border-[#EFEFEF] rounded-xl bg-white text-[#111827] font-medium focus:outline-hidden focus:border-gray-400 transition cursor-pointer"
                  >
                    {vaults.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name} ({v.vaultType || 'TREASURY'})
                      </option>
                    ))}
                    {vaults.length === 0 && <option value="">Primary Treasury Vault</option>}
                  </select>
                )}
              </div>

              {/* Asset & Available Balance */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-1.5">
                    Asset
                  </label>
                  <select
                    value={selectedAsset}
                    onChange={(e) => setSelectedAsset(e.target.value)}
                    className="w-full px-3.5 py-2 text-[13px] border border-[#EFEFEF] rounded-xl bg-white text-[#111827] font-semibold focus:outline-hidden focus:border-gray-400 transition cursor-pointer"
                  >
                    <option value="ETH">ETH (Ethereum)</option>
                    <option value="USDC">USDC (USD Coin)</option>
                    <option value="USDT">USDT (Tether)</option>
                    <option value="BNB">BNB (BNB Chain)</option>
                    <option value="BTC">BTC (Bitcoin)</option>
                    <option value="SOL">SOL (Solana)</option>
                    <option value="TRX">TRX (TRON)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-1.5">
                    Available Balance
                  </label>
                  <div className="px-3.5 py-2 bg-[#F8FAFC] border border-[#EFEFEF] rounded-xl text-[#111827] font-mono font-semibold truncate text-[13px]">
                    {availableBalance} {selectedAsset}
                  </div>
                </div>
              </div>

              {/* Destination Mode Selector (Internal Vault vs Wallet Address) */}
              <div className="space-y-1.5 pt-1">
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                  Destination Type
                </label>
                <div className="grid grid-cols-2 gap-2 p-1 bg-[#F4F5F7] rounded-xl border border-[#EFEFEF]">
                  <button
                    type="button"
                    onClick={() => setDestinationType('VAULT')}
                    className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                      destinationType === 'VAULT'
                        ? 'bg-white text-[#111827] shadow-xs border border-[#EFEFEF]'
                        : 'text-gray-500 hover:text-[#111827]'
                    }`}
                  >
                    <Building2 className="w-3.5 h-3.5 text-blue-600" />
                    <span>Internal Vault</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDestinationType('ADDRESS')}
                    className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                      destinationType === 'ADDRESS'
                        ? 'bg-white text-[#111827] shadow-xs border border-[#EFEFEF]'
                        : 'text-gray-500 hover:text-[#111827]'
                    }`}
                  >
                    <Wallet className="w-3.5 h-3.5 text-gray-600" />
                    <span>Wallet Address</span>
                  </button>
                </div>
              </div>

              {/* Destination Fields */}
              {destinationType === 'VAULT' ? (
                <div className="space-y-2">
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                    Destination Vault Account <span className="text-blue-600 font-normal lowercase">(Internal Custody Transfer)</span>
                  </label>
                  {targetVaults.length === 0 ? (
                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-600 text-xs">
                      You only have 1 vault. Create an additional vault in the Console to enable instant internal transfers.
                    </div>
                  ) : (
                    <>
                      <select
                        value={targetVaultId}
                        onChange={(e) => setTargetVaultId(e.target.value)}
                        className="w-full px-3.5 py-2 text-[13px] border border-[#EFEFEF] rounded-xl bg-white text-[#111827] font-medium focus:outline-hidden focus:border-gray-400 transition cursor-pointer"
                      >
                        {targetVaults.map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.name} ({v.vaultType || 'VAULT'})
                          </option>
                        ))}
                      </select>

                      {/* Resolved Deposit Address Preview */}
                      {resolvedTargetAddress ? (
                        <div className="p-2.5 bg-[#F8FAFC] border border-[#EFEFEF] rounded-xl flex items-center justify-between gap-2">
                          <div className="space-y-0.5 overflow-hidden min-w-0">
                            <div className="text-[10px] text-gray-500 font-semibold flex items-center gap-1.5">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                              <span className="truncate">Vault {targetVault?.name} • {selectedAsset} Deposit Address:</span>
                            </div>
                            <div className="font-mono text-[11px] text-[#111827] font-semibold truncate">
                              {resolvedTargetAddress}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleCopy(resolvedTargetAddress)}
                            className="px-2.5 py-1 bg-white border border-[#EFEFEF] hover:bg-[#F4F5F7] text-[#111827] text-[10.5px] font-semibold rounded-lg shrink-0 transition flex items-center gap-1 cursor-pointer"
                          >
                            {copied ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3 text-gray-500" />}
                            <span>{copied ? 'Copied' : 'Copy'}</span>
                          </button>
                        </div>
                      ) : (
                        <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-xl text-amber-800 text-[11px] flex items-center gap-2">
                          <AlertCircle className="w-4 h-4 shrink-0 text-amber-600" />
                          <span>
                            Vault <strong>{targetVault?.name}</strong> does not have an active wallet for {selectedAsset}. Switch to "Wallet Address" or add {selectedAsset} to that vault.
                          </span>
                        </div>
                      )}
                    </>
                  )}
                </div>
              ) : (
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-1.5">
                    Destination Address
                  </label>
                  <input
                    type="text"
                    placeholder={
                      selectedAsset === 'BTC'
                        ? 'bc1q... or tb1q...'
                        : selectedAsset === 'SOL'
                        ? 'Base58 Solana address...'
                        : selectedAsset === 'TRX'
                        ? 'T... TRON Base58Check address'
                        : '0x... 42-character EVM address'
                    }
                    value={destinationAddress}
                    onChange={(e) => setDestinationAddress(e.target.value)}
                    className="w-full px-3.5 py-2 text-[13px] border border-[#EFEFEF] rounded-xl font-mono text-[#111827] focus:outline-hidden focus:border-gray-400 transition"
                    required={destinationType === 'ADDRESS'}
                  />
                </div>
              )}

              {/* Amount */}
              <div>
                <div className="flex justify-between items-center mb-1.5">
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                    Transfer Amount
                  </label>
                  <button
                    type="button"
                    onClick={() => setAmount(availableBalance)}
                    className="text-blue-600 hover:text-blue-800 font-semibold text-[11px] cursor-pointer"
                  >
                    MAX
                  </button>
                </div>
                <div className="relative">
                  <input
                    type="number"
                    step="any"
                    placeholder="0.00"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full pl-3.5 pr-16 py-2 text-[13px] border border-[#EFEFEF] rounded-xl font-mono text-[#111827] font-semibold focus:outline-hidden focus:border-gray-400 transition"
                    required
                  />
                  <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 font-bold text-[12px]">
                    {selectedAsset}
                  </span>
                </div>
              </div>

              {/* Fee Level */}
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-1.5">
                  Network Fee Priority
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {['LOW', 'MEDIUM', 'HIGH'].map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setFeeLevel(lvl)}
                      className={`py-2 px-3 rounded-xl border text-[12px] font-semibold text-center transition cursor-pointer ${
                        feeLevel === lvl
                          ? 'border-[#111827] bg-[#111827] text-white shadow-xs'
                          : 'border-[#EFEFEF] bg-white text-gray-600 hover:bg-[#F4F5F7]'
                      }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              </div>

              {/* Preflight & MPC Protocol Overview */}
              <div className="p-3.5 bg-[#F8FAFC] border border-[#EFEFEF] rounded-xl space-y-2 text-[11.5px]">
                <div className="flex items-center justify-between text-[#111827] font-semibold flex-wrap gap-1">
                  <span className="flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Preflight Validation Protocol</span>
                  </span>
                  <span className="text-[10px] text-emerald-700 font-bold bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded-full">
                    {destinationType === 'VAULT' ? 'Internal Vault Transfer' : 'EOA MPC Custody'}
                  </span>
                </div>
                <div className="text-gray-500 space-y-1">
                  <div className="flex justify-between flex-wrap gap-1">
                    <span>Routing:</span>
                    <span className="font-semibold text-[#111827]">
                      {destinationType === 'VAULT' && targetVault
                        ? `${selectedVault?.name || 'Source'} → ${targetVault.name}`
                        : 'Vault → External Address'}
                    </span>
                  </div>
                  <div className="flex justify-between flex-wrap gap-1">
                    <span>Calldata Requirement:</span>
                    <span className="font-semibold text-emerald-600">0x (Calldata strictly forbidden)</span>
                  </div>
                  <div className="flex justify-between flex-wrap gap-1">
                    <span>Signing Gateway:</span>
                    <span className="font-semibold text-[#111827]">2-of-3 Threshold ECDSA (SECP256K1)</span>
                  </div>
                </div>
              </div>

              {/* Note / Memo */}
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-1.5">
                  Note / Reference (Optional)
                </label>
                <input
                  type="text"
                  placeholder={destinationType === 'VAULT' ? 'Internal vault reallocation memo' : 'Institutional settlement ref or memo'}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="w-full px-3.5 py-2 text-[13px] border border-[#EFEFEF] rounded-xl text-[#111827] focus:outline-hidden focus:border-gray-400 transition"
                />
              </div>
            </div>

            {/* Sticky Modal Footer: Always Visible and Pinned at Bottom */}
            <div className="px-5 sm:px-6 py-3.5 bg-[#FAFAFA] border-t border-[#EFEFEF] flex items-center justify-end gap-2.5 shrink-0">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 border border-[#EFEFEF] rounded-xl text-gray-600 hover:bg-[#F4F5F7] text-[12.5px] font-semibold transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || isMainnet || (destinationType === 'VAULT' && !resolvedTargetAddress)}
                className="px-5 py-2 bg-[#111827] hover:bg-black text-white text-[12.5px] font-semibold rounded-xl shadow-xs transition flex items-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                {submitting ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Signing...</span>
                  </>
                ) : (
                  <>
                    <span>Submit Transfer</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
