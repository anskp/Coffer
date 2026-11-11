import React, { useState, useEffect } from 'react';
import {
  KeyRound,
  Webhook,
  Users,
  ShieldAlert,
  Copy,
  Check,
  RefreshCw,
} from 'lucide-react';
import { fetchSettings } from '../services/api';

export function Settings() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [copiedKey, setCopiedKey] = useState(null);

  const loadSettings = async () => {
    try {
      setLoading(true);
      const res = await fetchSettings();
      setData(res);
    } catch (err) {
      console.error('Failed to load settings:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSettings();
  }, []);

  const handleCopy = (val) => {
    navigator.clipboard.writeText(val);
    setCopiedKey(val);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const { apiPrincipals, webhooks, users } = data || {};

  return (
    <div className="p-8 space-y-8 max-w-7xl mx-auto">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">Platform Configuration & API Keys</h1>
        <p className="text-sm text-slate-400">
          Fireblocks API credentials, signed JWT public key registration, IP allowlists, and webhook subscribers.
        </p>
      </div>

      {/* API Principals Section */}
      <div className="bg-[#121824] border border-[#222F47] rounded-xl p-6 space-y-4 shadow-sm">
        <h2 className="text-base font-bold text-white flex items-center gap-2">
          <KeyRound className="w-5 h-5 text-blue-400" />
          <span>Fireblocks Compatible API Principals</span>
        </h2>
        <p className="text-xs text-slate-400">
          Each key authenticates incoming HTTP requests via `X-API-Key` and RSA/ECDSA signed JWTs.
        </p>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#182133] text-slate-400 uppercase text-[10px] tracking-wider font-semibold">
              <tr>
                <th className="py-3 px-4">Name</th>
                <th className="py-3 px-4">API Key ID (X-API-Key)</th>
                <th className="py-3 px-4">Role</th>
                <th className="py-3 px-4">IP Allowlist</th>
                <th className="py-3 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#222F47] text-slate-200">
              {apiPrincipals?.map((p) => (
                <tr key={p.id} className="hover:bg-[#182133]/60 transition-colors">
                  <td className="py-3 px-4 font-semibold text-white">{p.name}</td>
                  <td className="py-3 px-4 font-mono text-slate-300">
                    <div className="flex items-center gap-2">
                      <span>{p.apiKey}</span>
                      <button
                        onClick={() => handleCopy(p.apiKey)}
                        className="text-slate-500 hover:text-slate-300"
                      >
                        {copiedKey === p.apiKey ? (
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </td>
                  <td className="py-3 px-4 font-mono text-blue-400">{p.role}</td>
                  <td className="py-3 px-4 font-mono text-slate-400">
                    {p.ipAllowlist?.length > 0 ? p.ipAllowlist.join(', ') : '0.0.0.0/0 (Open)'}
                  </td>
                  <td className="py-3 px-4">
                    <span className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-emerald-500/20 text-emerald-300">
                      {p.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Webhooks Section */}
      <div className="bg-[#121824] border border-[#222F47] rounded-xl p-6 space-y-4 shadow-sm">
        <h2 className="text-base font-bold text-white flex items-center gap-2">
          <Webhook className="w-5 h-5 text-purple-400" />
          <span>Webhook Endpoints & Outbox Dispatcher</span>
        </h2>
        <p className="text-xs text-slate-400">
          Delivers cryptographic transaction updates with `X-Coffer-Signature: sha256=...` HMAC authentication.
        </p>

        {webhooks?.length === 0 ? (
          <div className="p-6 bg-[#182133]/50 rounded-lg text-center text-xs text-slate-400">
            No webhook endpoints registered. Use POST /v1/webhooks to subscribe external applications.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#182133] text-slate-400 uppercase text-[10px] tracking-wider font-semibold">
                <tr>
                  <th className="py-3 px-4">Target URL</th>
                  <th className="py-3 px-4">Event Subscriptions</th>
                  <th className="py-3 px-4">HMAC Secret</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#222F47] text-slate-200">
                {webhooks?.map((w) => (
                  <tr key={w.id} className="hover:bg-[#182133]/60 transition-colors">
                    <td className="py-3 px-4 font-mono text-blue-400">{w.url}</td>
                    <td className="py-3 px-4 font-mono text-slate-300">
                      {Array.isArray(w.events) ? w.events.join(', ') : 'ALL_EVENTS'}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-500">
                      {w.secret ? `${w.secret.substring(0, 8)}...` : 'Configured'}
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-emerald-500/20 text-emerald-300">
                        {w.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Authorized Users Section */}
      <div className="bg-[#121824] border border-[#222F47] rounded-xl p-6 space-y-4 shadow-sm">
        <h2 className="text-base font-bold text-white flex items-center gap-2">
          <Users className="w-5 h-5 text-emerald-400" />
          <span>Institutional Operators & Approvers</span>
        </h2>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#182133] text-slate-400 uppercase text-[10px] tracking-wider font-semibold">
              <tr>
                <th className="py-3 px-4">Email</th>
                <th className="py-3 px-4">Access Role</th>
                <th className="py-3 px-4">MFA Enforcement</th>
                <th className="py-3 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#222F47] text-slate-200">
              {users?.map((u) => (
                <tr key={u.id} className="hover:bg-[#182133]/60 transition-colors">
                  <td className="py-3 px-4 font-semibold text-white">{u.email}</td>
                  <td className="py-3 px-4 font-mono text-blue-400">{u.role}</td>
                  <td className="py-3 px-4 font-mono text-slate-400">
                    {u.mfaEnabled ? 'ENFORCED (TOTP)' : 'HARDWARE KEY'}
                  </td>
                  <td className="py-3 px-4">
                    <span className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-emerald-500/20 text-emerald-300">
                      {u.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

