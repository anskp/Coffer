/**
 * @file pages/ApiPrincipals.jsx
 * @description Machine API Principals & Authentication Screen.
 * Uses clean line-based institutional design with high-contrast visible typography and zero black card styles.
 */

import React, { useState, useEffect } from 'react';
import {
  KeyRound,
  Plus,
  Copy,
  Check,
  RotateCw,
  Trash2,
  ShieldAlert,
  AlertTriangle,
  Network,
  RefreshCw,
  CheckCircle2,
  Lock,
} from 'lucide-react';
import {
  fetchApiPrincipals,
  createApiPrincipal,
  rotateApiPrincipalSecret,
  revokeApiPrincipal,
  addIpAllowlist,
  removeIpAllowlist,
} from '../services/api';
import { useAuth } from '../context/AuthContext';

export function ApiPrincipals() {
  const { hasPermission } = useAuth();
  const canManagePrincipals = hasPermission('api_principals:manage');

  const [principals, setPrincipals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [copiedKey, setCopiedKey] = useState(null);

  // Creation modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [principalName, setPrincipalName] = useState('');
  const [principalRole, setPrincipalRole] = useState('OPERATOR');
  const [initialIps, setInitialIps] = useState('');
  const [createdSecretData, setCreatedSecretData] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);

  // Rotation modal
  const [rotateTarget, setRotateTarget] = useState(null);
  const [rotatedSecretData, setRotatedSecretData] = useState(null);

  // Revocation modal
  const [revokeTarget, setRevokeTarget] = useState(null);

  // IP Allowlist manager modal
  const [ipManagerTarget, setIpManagerTarget] = useState(null);
  const [newCidr, setNewCidr] = useState('');
  const [cidrDescription, setCidrDescription] = useState('');

  const loadPrincipals = async () => {
    try {
      setLoading(true);
      const res = await fetchApiPrincipals();
      setPrincipals(Array.isArray(res) ? res : []);
    } catch (err) {
      console.error('Failed to load API principals:', err);
      setPrincipals([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPrincipals();
  }, []);

  const handleCopy = (text, keyId) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(keyId);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!principalName.trim()) return;

    try {
      setActionLoading(true);
      const ips = initialIps
        ? initialIps.split(',').map((s) => s.trim()).filter(Boolean)
        : [];

      const result = await createApiPrincipal({
        name: principalName.trim(),
        role: principalRole,
        allowedIps: ips,
      });

      setCreatedSecretData(result);
      setPrincipalName('');
      setInitialIps('');
      loadPrincipals();
    } catch (err) {
      alert(`Failed to create API principal: ${err.message}`);
    } finally {
      setActionLoading(false);
    }
  };

  const handleRotate = async () => {
    if (!rotateTarget) return;
    try {
      setActionLoading(true);
      const result = await rotateApiPrincipalSecret(rotateTarget.id);
      setRotatedSecretData(result);
      setRotateTarget(null);
      loadPrincipals();
    } catch (err) {
      alert(`Secret rotation failed: ${err.message}`);
    } finally {
      setActionLoading(false);
    }
  };

  const handleRevoke = async () => {
    if (!revokeTarget) return;
    try {
      setActionLoading(true);
      await revokeApiPrincipal(revokeTarget.id);
      setRevokeTarget(null);
      loadPrincipals();
    } catch (err) {
      alert(`Revocation failed: ${err.message}`);
    } finally {
      setActionLoading(false);
    }
  };

  const handleAddIp = async (e) => {
    e.preventDefault();
    if (!ipManagerTarget || !newCidr.trim()) return;

    try {
      setActionLoading(true);
      await addIpAllowlist(ipManagerTarget.id, newCidr.trim(), cidrDescription.trim());
      setNewCidr('');
      setCidrDescription('');
      const updated = await fetchApiPrincipals();
      setPrincipals(updated || []);
      const refetched = updated?.find((p) => p.id === ipManagerTarget.id);
      if (refetched) setIpManagerTarget(refetched);
    } catch (err) {
      alert(`Failed to add IP allowlist: ${err.message}`);
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="p-8 space-y-6 max-w-7xl mx-auto select-none">
      {/* Header Row */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-[#E5E7EB]">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#0F1E36] flex items-center gap-2.5">
            <KeyRound className="w-6 h-6 text-blue-600" />
            <span>Machine API Principals & Authentication</span>
          </h1>
          <p className="text-xs sm:text-sm text-[#64748B] mt-1">
            Programmatic institutional access via Fireblocks-compliant API keys, signed JWT verifiers, and IP allowlists.
          </p>
        </div>

        {canManagePrincipals && (
          <button
            onClick={() => {
              setCreatedSecretData(null);
              setShowCreateModal(true);
            }}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg shadow-sm shadow-blue-600/20 transition-all self-start md:self-auto cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Issue API Principal</span>
          </button>
        )}
      </div>

      {/* Principals Table */}
      <div className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#FAFAFA] border-b border-[#E5E7EB] text-[#64748B] uppercase text-[10px] tracking-wider font-semibold">
              <tr>
                <th className="py-3.5 px-6">Principal Name</th>
                <th className="py-3.5 px-6">API Key Identifier (X-API-Key)</th>
                <th className="py-3.5 px-6">Assigned Role</th>
                <th className="py-3.5 px-6">IP Allowlist</th>
                <th className="py-3.5 px-6">Status</th>
                <th className="py-3.5 px-6">Last Used</th>
                {canManagePrincipals && <th className="py-3.5 px-6 text-right">Security Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9] text-[#0F1E36]">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-[#64748B]">
                    <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-blue-600" />
                    <span>Loading machine principals...</span>
                  </td>
                </tr>
              ) : principals.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-[#64748B]">
                    No machine API principals configured. Create one to enable external SDK integration.
                  </td>
                </tr>
              ) : (
                principals.map((p) => (
                  <tr key={p.id} className="hover:bg-[#F8FAFC] transition-colors">
                    <td className="py-3.5 px-6">
                      <div className="font-bold text-[#0F1E36]">{p.name}</div>
                      <div className="text-[11px] text-[#64748B] font-mono">ID: {p.id.substring(0, 13)}...</div>
                    </td>
                    <td className="py-3.5 px-6 font-mono text-slate-700">
                      <div className="flex items-center gap-2">
                        <span>{p.apiKey}</span>
                        <button
                          onClick={() => handleCopy(p.apiKey, p.id)}
                          className="text-slate-400 hover:text-blue-600 transition-colors cursor-pointer"
                          title="Copy API Key"
                        >
                          {copiedKey === p.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </td>
                    <td className="py-3.5 px-6">
                      <span className="font-mono px-2 py-0.5 rounded text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                        {p.role}
                      </span>
                    </td>
                    <td className="py-3.5 px-6 font-mono text-slate-600">
                      {p.allowedIps?.length > 0 ? `${p.allowedIps.length} allowed` : '0.0.0.0/0 (Open)'}
                    </td>
                    <td className="py-3.5 px-6">
                      {p.status === 'ACTIVE' ? (
                        <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          ACTIVE
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                          REVOKED
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-6 font-mono text-slate-500">
                      {p.lastUsedAt ? new Date(p.lastUsedAt).toLocaleDateString() : 'Never'}
                    </td>
                    {canManagePrincipals && (
                      <td className="py-3.5 px-6 text-right">
                        {p.status === 'ACTIVE' && (
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={() => setRotateTarget(p)}
                              className="px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold transition-colors cursor-pointer"
                              title="Rotate Secret"
                            >
                              Rotate
                            </button>
                            <button
                              onClick={() => setRevokeTarget(p)}
                              className="px-2.5 py-1 rounded bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-semibold border border-rose-200 transition-colors cursor-pointer"
                              title="Revoke Principal"
                            >
                              Revoke
                            </button>
                          </div>
                        )}
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ONE-TIME SECRET DISPLAY MODAL */}
      {createdSecretData && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white border-2 border-emerald-500 rounded-2xl p-7 w-full max-w-lg shadow-2xl space-y-4">
            <div className="w-12 h-12 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600">
              <CheckCircle2 className="w-6 h-6" />
            </div>

            <div>
              <h2 className="text-base font-bold text-[#0F1E36]">API Principal Created Successfully</h2>
              <p className="text-xs text-[#64748B] mt-1">
                Your API credential has been provisioned. This is the <strong>only time</strong> the secret key will ever be displayed.
              </p>
            </div>

            <div className="p-4 bg-[#F8FAFC] border border-[#E5E7EB] rounded-xl space-y-3 font-mono text-xs">
              <div>
                <span className="text-[10px] text-[#64748B] uppercase tracking-wider block mb-1">
                  X-API-Key (Public Identifier)
                </span>
                <div className="text-blue-700 bg-white p-2 rounded border border-[#CBD5E1] break-all select-all font-semibold">
                  {createdSecretData.apiKey}
                </div>
              </div>

              <div>
                <span className="text-[10px] text-amber-700 uppercase tracking-wider block mb-1 font-semibold flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                  <span>One-Time Secret Key</span>
                </span>
                <div className="text-emerald-700 bg-white p-2.5 rounded border border-emerald-300 break-all select-all font-bold">
                  {createdSecretData.secret}
                </div>
              </div>
            </div>

            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-800 text-xs flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>
                <strong>Warning:</strong> COFFER hashes all secrets using cryptographic SHA-256 before storing. We cannot recover or reveal this secret again if lost.
              </span>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-[#E5E7EB]">
              <button
                onClick={() => handleCopy(createdSecretData.secret, 'modal_secret')}
                className="px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold flex items-center gap-2 cursor-pointer"
              >
                {copiedKey === 'modal_secret' ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-600" />
                    <span>Secret Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    <span>Copy Secret Key</span>
                  </>
                )}
              </button>

              <button
                onClick={() => setCreatedSecretData(null)}
                className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm cursor-pointer"
              >
                I Have Saved My Secret
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CREATE API PRINCIPAL MODAL */}
      {showCreateModal && !createdSecretData && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#CBD5E1] rounded-2xl p-6 w-full max-w-md shadow-2xl space-y-4">
            <h2 className="text-base font-bold text-[#0F1E36] flex items-center gap-2">
              <Plus className="w-5 h-5 text-blue-600" />
              <span>Issue New API Principal</span>
            </h2>

            <form onSubmit={handleCreate} className="space-y-3 pt-1">
              <div>
                <label className="block text-xs font-semibold text-[#0F1E36] mb-1">Principal Name / Application</label>
                <input
                  type="text"
                  required
                  value={principalName}
                  onChange={(e) => setPrincipalName(e.target.value)}
                  placeholder="Trading Bot Gateway / Settlement Engine"
                  className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg px-3 py-2 text-xs text-[#0F1E36] focus:outline-hidden focus:border-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0F1E36] mb-1">Assigned Role</label>
                <select
                  value={principalRole}
                  onChange={(e) => setPrincipalRole(e.target.value)}
                  className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg px-3 py-2 text-xs text-[#0F1E36] focus:outline-hidden focus:border-blue-600"
                >
                  <option value="OPERATOR">Operator (Transfer Construction & Read)</option>
                  <option value="ADMIN">Admin (Full Custody Management)</option>
                  <option value="AUDITOR">Auditor (Read-Only Compliance)</option>
                  <option value="VIEWER">Viewer (Public Balances Only)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0F1E36] mb-1">
                  IP Allowlist (Comma separated CIDRs, optional)
                </label>
                <input
                  type="text"
                  value={initialIps}
                  onChange={(e) => setInitialIps(e.target.value)}
                  placeholder="192.168.1.0/24, 10.0.0.1"
                  className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg px-3 py-2 text-xs text-[#0F1E36] focus:outline-hidden focus:border-blue-600 font-mono"
                />
                <span className="text-[10px] text-[#64748B] mt-1 block">Leave blank for unrestricted access.</span>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#E5E7EB]">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold shadow-sm cursor-pointer"
                >
                  {actionLoading ? 'Issuing...' : 'Generate Key & Secret'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ROTATE CONFIRMATION MODAL */}
      {rotateTarget && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#CBD5E1] rounded-2xl p-6 w-full max-w-md shadow-2xl space-y-4">
            <h2 className="text-base font-bold text-[#0F1E36] flex items-center gap-2">
              <RotateCw className="w-5 h-5 text-blue-600" />
              <span>Rotate API Secret</span>
            </h2>

            <p className="text-xs text-[#0F1E36] leading-relaxed">
              Are you sure you want to rotate the credential for{' '}
              <span className="font-bold text-slate-900">{rotateTarget.name}</span>?
            </p>

            <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-amber-800 text-xs">
              The existing secret will be invalidated immediately. Any active client using the old secret will receive 401 Unauthenticated.
            </div>

            <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#E5E7EB]">
              <button
                onClick={() => setRotateTarget(null)}
                className="px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleRotate}
                disabled={actionLoading}
                className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm cursor-pointer"
              >
                {actionLoading ? 'Rotating...' : 'Confirm Rotation'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* REVOKE CONFIRMATION MODAL */}
      {revokeTarget && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#CBD5E1] rounded-2xl p-6 w-full max-w-md shadow-2xl space-y-4">
            <h2 className="text-base font-bold text-rose-600 flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-rose-600" />
              <span>Revoke API Principal</span>
            </h2>

            <p className="text-xs text-[#0F1E36]">
              Permanently revoke machine principal <span className="font-bold text-slate-900">{revokeTarget.name}</span>?
            </p>

            <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-rose-700 text-xs">
              All API requests with this API Key will be permanently blocked.
            </div>

            <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#E5E7EB]">
              <button
                onClick={() => setRevokeTarget(null)}
                className="px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleRevoke}
                disabled={actionLoading}
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-sm cursor-pointer"
              >
                {actionLoading ? 'Revoking...' : 'Confirm Revocation'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
