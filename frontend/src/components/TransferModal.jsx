/**
 * @file components/TransferModal.jsx
 * @description Fireblocks-style institutional Transfer modal for initiating asset transfers.
 * Supports sending via Wallet Address and via Internal Vault Name (user's vaults only).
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
    return (Number(raw) / 1e18).toFixed(4);
  } catch {
    return amountStr;
  }
}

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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
      <div className="bg-white rounded-xl shadow-2xl border border-[#E5E7EB] w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#E5E7EB] flex items-center justify-between bg-white">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#0F1E36] text-white flex items-center justify-center font-bold text-sm">
              ⇄
            </div>
            <div>
              <h2 className="text-base font-bold text-[#0F1E36]">New Transfer</h2>
              <p className="text-xs text-[#64748B]">Initiate sovereign MPC asset transfer</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-[#94A3B8] hover:text-[#0F1E36] hover:bg-[#F1F5F9] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Success Screen */}
        {successResult ? (
          <div className="p-6 text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#0F1E36]">Transfer Request Submitted</h3>
              <p className="text-xs text-[#64748B] mt-1">
                Transaction ID: <span className="font-mono text-[#0F1E36] font-semibold">{successResult.id || successResult.txId || 'TX-CONFIRMED'}</span>
              </p>
            </div>
            <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg p-3 text-xs text-left space-y-1.5">
              <div className="flex justify-between">
                <span className="text-[#64748B]">Status:</span>
                <span className="font-semibold text-emerald-600">
                  {successResult.status === 'PENDING_APPROVAL' ? 'PENDING_APPROVAL' : 'QUEUED (SIGNED)'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64748B]">Amount:</span>
                <span className="font-semibold text-[#0F1E36]">{amount} {selectedAsset}</span>
              </div>
              {successResult.destVaultName && (
                <div className="flex justify-between">
                  <span className="text-[#64748B]">Target Vault:</span>
                  <span className="font-semibold text-blue-600 flex items-center gap-1">
                    <Building2 className="w-3.5 h-3.5" />
                    {successResult.destVaultName} (Internal)
                  </span>
                </div>
              )}
              <div className="flex justify-between items-center">
                <span className="text-[#64748B]">Destination:</span>
                <span className="font-mono text-[#0F1E36] text-[11px] truncate max-w-[220px]">
                  {successResult.resolvedDestAddress || destinationAddress}
                </span>
              </div>
            </div>
            <button
              onClick={onClose}
              className="w-full py-2 bg-[#0F1E36] hover:bg-[#1E293B] text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
            >
              Done
            </button>
          </div>
        ) : (
          /* Transfer Form */
          <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs">
            {error && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-600 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Target Network */}
            <div>
              <label className="block font-semibold text-[#334155] mb-1">Target Blockchain Network</label>
              <select
                value={modalNetwork}
                onChange={(e) => {
                  setModalNetwork(e.target.value);
                  const net = supportedNetworks.find((n) => n.code === e.target.value);
                  if (net) setSelectedAsset(net.symbol);
                }}
                className="w-full px-3 py-2 border border-[#CBD5E1] rounded-lg bg-white text-[#0F1E36] font-semibold focus:outline-hidden focus:ring-2 focus:ring-blue-500"
              >
                {supportedNetworks.map((n) => (
                  <option key={n.code} value={n.code}>
                    {n.name} [{n.env}] (Chain ID: {n.chainId})
                  </option>
                ))}
              </select>
            </div>

            {isMainnet && (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-amber-800 text-[11px] flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" />
                <span>
                  <strong>Part 3 Guardrail:</strong> Mainnet threshold signing is disabled. Select Ethereum Sepolia or BNB Testnet to execute live MPC transfers.
                </span>
              </div>
            )}

            {/* Source Vault */}
            <div>
              <label className="block font-semibold text-[#334155] mb-1">Source Vault Account</label>
              {loadingVaults ? (
                <div className="py-2 text-[#94A3B8]">Loading vaults...</div>
              ) : (
                <select
                  value={sourceVaultId}
                  onChange={(e) => setSourceVaultId(e.target.value)}
                  className="w-full px-3 py-2 border border-[#CBD5E1] rounded-lg bg-white text-[#0F1E36] font-medium focus:outline-hidden focus:ring-2 focus:ring-blue-500"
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
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-[#334155] mb-1">Asset</label>
                <select
                  value={selectedAsset}
                  onChange={(e) => setSelectedAsset(e.target.value)}
                  className="w-full px-3 py-2 border border-[#CBD5E1] rounded-lg bg-white text-[#0F1E36] font-semibold focus:outline-hidden focus:ring-2 focus:ring-blue-500"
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
                <label className="block font-semibold text-[#334155] mb-1">Available Balance</label>
                <div className="px-3 py-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-[#0F1E36] font-mono font-semibold truncate">
                  {availableBalance} {selectedAsset}
                </div>
              </div>
            </div>

            {/* Destination Mode Selector (Internal Vault vs Wallet Address) */}
            <div className="space-y-1.5 pt-1">
              <label className="block font-semibold text-[#334155]">Destination Type</label>
              <div className="grid grid-cols-2 gap-2 p-1 bg-[#F1F5F9] rounded-lg border border-[#E2E8F0]">
                <button
                  type="button"
                  onClick={() => setDestinationType('VAULT')}
                  className={`py-1.5 px-3 rounded-md text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                    destinationType === 'VAULT'
                      ? 'bg-white text-[#0F1E36] shadow-xs border border-[#CBD5E1]'
                      : 'text-[#64748B] hover:text-[#0F1E36]'
                  }`}
                >
                  <Building2 className="w-3.5 h-3.5 text-blue-600" />
                  <span>Internal Vault</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDestinationType('ADDRESS')}
                  className={`py-1.5 px-3 rounded-md text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                    destinationType === 'ADDRESS'
                      ? 'bg-white text-[#0F1E36] shadow-xs border border-[#CBD5E1]'
                      : 'text-[#64748B] hover:text-[#0F1E36]'
                  }`}
                >
                  <Wallet className="w-3.5 h-3.5 text-slate-600" />
                  <span>Wallet Address</span>
                </button>
              </div>
            </div>

            {/* Destination Fields */}
            {destinationType === 'VAULT' ? (
              <div className="space-y-2">
                <label className="block font-semibold text-[#334155]">
                  Destination Vault Account <span className="text-blue-600 font-normal">(Internal Custody Transfer)</span>
                </label>
                {targetVaults.length === 0 ? (
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-slate-600 text-xs">
                    You only have 1 vault. Create an additional vault in the Console to enable instant internal transfers.
                  </div>
                ) : (
                  <>
                    <select
                      value={targetVaultId}
                      onChange={(e) => setTargetVaultId(e.target.value)}
                      className="w-full px-3 py-2 border border-[#CBD5E1] rounded-lg bg-white text-[#0F1E36] font-medium focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                    >
                      {targetVaults.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.name} ({v.vaultType || 'VAULT'})
                        </option>
                      ))}
                    </select>

                    {/* Resolved Deposit Address Preview */}
                    {resolvedTargetAddress ? (
                      <div className="p-2.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg flex items-center justify-between gap-2">
                        <div className="space-y-0.5 overflow-hidden">
                          <div className="text-[10px] text-[#64748B] font-semibold flex items-center gap-1.5">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block" />
                            <span>Vault {targetVault?.name} • {selectedAsset} Deposit Address:</span>
                          </div>
                          <div className="font-mono text-[11px] text-[#0F1E36] font-semibold truncate">
                            {resolvedTargetAddress}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCopy(resolvedTargetAddress)}
                          className="px-2 py-1 bg-white border border-[#CBD5E1] hover:bg-[#F1F5F9] text-[#0F1E36] text-[10px] font-semibold rounded shrink-0 transition-colors flex items-center gap-1 cursor-pointer"
                        >
                          {copied ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3 text-[#64748B]" />}
                          <span>{copied ? 'Copied' : 'Copy'}</span>
                        </button>
                      </div>
                    ) : (
                      <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-lg text-amber-800 text-[11px] flex items-center gap-2">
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
                <label className="block font-semibold text-[#334155] mb-1">Destination Address</label>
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
                  className="w-full px-3 py-2 border border-[#CBD5E1] rounded-lg font-mono text-[#0F1E36] focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                  required={destinationType === 'ADDRESS'}
                />
              </div>
            )}

            {/* Amount */}
            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="font-semibold text-[#334155]">Transfer Amount</label>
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
                  className="w-full px-3 py-2 border border-[#CBD5E1] rounded-lg font-mono text-[#0F1E36] font-semibold focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                  required
                />
                <span className="absolute right-3 top-2 text-[#94A3B8] font-bold">
                  {selectedAsset}
                </span>
              </div>
            </div>

            {/* Fee Level */}
            <div>
              <label className="block font-semibold text-[#334155] mb-1">Network Fee Priority</label>
              <div className="grid grid-cols-3 gap-2">
                {['LOW', 'MEDIUM', 'HIGH'].map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setFeeLevel(lvl)}
                    className={`py-1.5 px-3 rounded-lg border font-semibold text-center transition-all cursor-pointer ${
                      feeLevel === lvl
                        ? 'border-[#0F1E36] bg-[#0F1E36] text-white shadow-xs'
                        : 'border-[#CBD5E1] bg-white text-[#475569] hover:bg-[#F8FAFC]'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>

            {/* Preflight & MPC Protocol Overview */}
            <div className="p-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg space-y-1.5 text-[11px]">
              <div className="flex items-center justify-between text-[#0F1E36] font-semibold">
                <span className="flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Preflight Validation Protocol</span>
                </span>
                <span className="text-[10px] text-emerald-600 font-bold bg-emerald-50 px-1.5 py-0.5 rounded">
                  {destinationType === 'VAULT' ? 'Internal Vault Transfer' : 'EOA MPC Custody'}
                </span>
              </div>
              <div className="text-[#64748B] space-y-0.5">
                <div className="flex justify-between">
                  <span>Routing:</span>
                  <span className="font-semibold text-[#0F1E36]">
                    {destinationType === 'VAULT' && targetVault
                      ? `${selectedVault?.name || 'Source'} → ${targetVault.name}`
                      : 'Vault → External Address'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Calldata Requirement:</span>
                  <span className="font-semibold text-emerald-600">0x (Calldata strictly forbidden)</span>
                </div>
                <div className="flex justify-between">
                  <span>Signing Gateway:</span>
                  <span className="font-semibold text-[#0F1E36]">2-of-3 Threshold ECDSA (SECP256K1)</span>
                </div>
              </div>
            </div>

            {/* Note / Memo */}
            <div>
              <label className="block font-semibold text-[#334155] mb-1">Note / Reference (Optional)</label>
              <input
                type="text"
                placeholder={destinationType === 'VAULT' ? 'Internal vault reallocation memo' : 'Institutional settlement ref or memo'}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="w-full px-3 py-2 border border-[#CBD5E1] rounded-lg text-[#0F1E36] focus:outline-hidden focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* Footer Buttons */}
            <div className="pt-3 border-t border-[#E5E7EB] flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 border border-[#CBD5E1] rounded-lg text-[#475569] hover:bg-[#F8FAFC] font-semibold transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || isMainnet || (destinationType === 'VAULT' && !resolvedTargetAddress)}
                className="px-5 py-2 bg-[#0F1E36] hover:bg-[#1E293B] text-white font-semibold rounded-lg shadow-sm transition-colors flex items-center gap-2 disabled:opacity-50 cursor-pointer"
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
