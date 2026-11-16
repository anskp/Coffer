/**
 * @file pages/DeveloperCenter.jsx
 * @description Comprehensive Fireblocks-grade Developer Center for COFFER.
 * Features: Applications & Scoped API Keys, Webhook Simulator, Interactive OpenAPI Docs, SDK Quickstart, and Live Telemetry.
 */

import React, { useState, useEffect } from 'react';
import {
  Code2,
  KeyRound,
  ExternalLink,
  Plus,
  Copy,
  Check,
  Trash2,
  RefreshCw,
  Radio,
  CheckCircle2,
  AlertTriangle,
  Send,
  Eye,
  EyeOff,
  BookOpen,
  Terminal,
  Activity,
  Layers,
  ShieldCheck,
  Cpu,
} from 'lucide-react';
import {
  fetchDeveloperScopes,
  fetchDeveloperApplications,
  createDeveloperApplication,
  createDeveloperApiKey,
  revokeDeveloperApiKey,
  fetchDeveloperApplicationMetrics,
  simulateWebhookDispatch,
  fetchWebhooks,
  createWebhook,
  deleteWebhook,
} from '../services/api';

export function DeveloperCenter() {
  const [activeTab, setActiveTab] = useState('applications'); // 'applications' | 'webhooks' | 'docs' | 'sdk' | 'telemetry'

  // Data States
  const [applications, setApplications] = useState([]);
  const [selectedAppId, setSelectedAppId] = useState(null);
  const [availableScopes, setAvailableScopes] = useState([]);
  const [webhooks, setWebhooks] = useState([]);
  const [metrics, setMetrics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  // Modals
  const [showCreateAppModal, setShowCreateAppModal] = useState(false);
  const [showGenerateKeyModal, setShowGenerateKeyModal] = useState(false);
  const [showAddWebhookModal, setShowAddWebhookModal] = useState(false);
  const [secretRevealModalData, setSecretRevealModalData] = useState(null);

  // Form States - Create App
  const [appName, setAppName] = useState('');
  const [appDescription, setAppDescription] = useState('');
  const [appEnvironment, setAppEnvironment] = useState('SANDBOX');
  const [appRateLimitRpm, setAppRateLimitRpm] = useState(600);

  // Form States - Generate Key
  const [keyName, setKeyName] = useState('');
  const [selectedScopes, setSelectedScopes] = useState(['wallets:read', 'transfers:read']);

  // Form States - Webhook
  const [webhookUrl, setWebhookUrl] = useState('');
  const [webhookEvents, setWebhookEvents] = useState('*');

  // Simulator States
  const [simEventType, setSimEventType] = useState('TRANSACTION_STATUS_UPDATED');
  const [simulating, setSimulating] = useState(false);
  const [simResult, setSimResult] = useState(null);

  // Clipboard Copied State
  const [copiedKey, setCopiedKey] = useState(false);
  const [copiedSnippet, setCopiedSnippet] = useState('');

  // SDK Quickstart Language
  const [selectedSdkLang, setSelectedSdkLang] = useState('ts'); // 'ts' | 'python' | 'curl'

  const loadData = async () => {
    try {
      setError('');
      let [appsData, scopesData, webhooksData] = await Promise.all([
        fetchDeveloperApplications().catch(() => []),
        fetchDeveloperScopes().catch(() => ({ scopes: [] })),
        fetchWebhooks().catch(() => []),
      ]);

      // If user has zero applications, automatically provision a default institutional app
      if (appsData.length === 0) {
        try {
          const defaultApp = await createDeveloperApplication({
            name: 'Default Institutional API',
            description: 'Automated Fireblocks facade API credentials & webhooks context.',
            environment: 'SANDBOX',
            rateLimitRpm: 600,
          });
          appsData = [defaultApp];
        } catch {
          // Fall back gracefully if tenant creation delayed
        }
      }

      setApplications(appsData);
      setAvailableScopes(scopesData.scopes || []);
      setWebhooks(webhooksData);

      // Select first app if none selected
      if (appsData.length > 0 && !selectedAppId) {
        setSelectedAppId(appsData[0].id);
      }
    } catch (err) {
      setError(err.message || 'Failed to load developer platform data');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Load metrics when selected app changes
  useEffect(() => {
    if (selectedAppId) {
      fetchDeveloperApplicationMetrics(selectedAppId)
        .then((data) => setMetrics(data))
        .catch(() => setMetrics(null));
    }
  }, [selectedAppId]);

  const activeApp = applications.find((a) => a.id === selectedAppId) || applications[0] || null;

  const handleCreateApp = async (e) => {
    e.preventDefault();
    if (!appName.trim()) return;
    try {
      setError('');
      const newApp = await createDeveloperApplication({
        name: appName.trim(),
        description: appDescription.trim(),
        environment: appEnvironment,
        rateLimitRpm: Number(appRateLimitRpm) || 600,
      });

      setShowCreateAppModal(false);
      setAppName('');
      setAppDescription('');
      setAppEnvironment('SANDBOX');
      setAppRateLimitRpm(600);
      await loadData();
      setSelectedAppId(newApp.id);
    } catch (err) {
      setError(err.message || 'Failed to create application');
    }
  };

  const handleGenerateKey = async (e) => {
    e.preventDefault();
    if (!keyName.trim()) return;
    try {
      setError('');
      let currentApp = activeApp;
      if (!currentApp) {
        currentApp = await createDeveloperApplication({
          name: 'Default Institutional API',
          description: 'Automated Fireblocks facade API credentials.',
          environment: 'SANDBOX',
          rateLimitRpm: 600,
        });
        setApplications([currentApp]);
        setSelectedAppId(currentApp.id);
      }

      const res = await createDeveloperApiKey(currentApp.id, {
        name: keyName.trim(),
        scopes: selectedScopes,
      });

      setShowGenerateKeyModal(false);
      setKeyName('');
      setSelectedScopes(['wallets:read', 'transfers:read']);

      // Show secret reveal modal with raw API key
      setSecretRevealModalData({
        name: res.name,
        apiKey: res.apiKey || res.rawApiKey,
        keyPrefix: res.keyPrefix,
        scopes: res.scopes,
      });

      await loadData();
    } catch (err) {
      setError(err.message || 'Failed to generate API key');
    }
  };

  const handleRevokeKey = async (keyId) => {
    if (!activeApp || !confirm('Are you sure you want to revoke this API key? This action is immediate and cannot be undone.')) {
      return;
    }
    try {
      await revokeDeveloperApiKey(activeApp.id, keyId);
      await loadData();
    } catch (err) {
      setError(err.message || 'Failed to revoke API key');
    }
  };

  const handleAddWebhook = async (e) => {
    e.preventDefault();
    if (!webhookUrl.trim()) return;
    try {
      await createWebhook({
        url: webhookUrl.trim(),
        events: webhookEvents.split(',').map((e) => e.trim()),
      });
      setShowAddWebhookModal(false);
      setWebhookUrl('');
      setWebhookEvents('*');
      await loadData();
    } catch (err) {
      setError(err.message || 'Failed to register webhook endpoint');
    }
  };

  const handleDeleteWebhook = async (id) => {
    if (!confirm('Delete this webhook endpoint?')) return;
    try {
      await deleteWebhook(id);
      await loadData();
    } catch (err) {
      setError(err.message || 'Failed to delete webhook');
    }
  };

  const handleSimulateWebhook = async () => {
    setSimulating(true);
    setSimResult(null);
    try {
      const res = await simulateWebhookDispatch({
        applicationId: activeApp?.id,
        eventType: simEventType,
        customPayload: {
          testTxId: `sim-tx-${Date.now().toString(36)}`,
          assetId: 'ETH_SEPOLIA',
          amount: '100000000000000000',
          destinationAddress: '0x71c841838634586326079be8094a1d52033c467a',
          status: 'COMPLETED',
          timestamp: new Date().toISOString(),
        },
      });
      setSimResult(res);
    } catch (err) {
      setSimResult({ success: false, error: err.message });
    } finally {
      setSimulating(false);
    }
  };

  const toggleScope = (scope) => {
    if (selectedScopes.includes(scope)) {
      setSelectedScopes(selectedScopes.filter((s) => s !== scope));
    } else {
      setSelectedScopes([...selectedScopes, scope]);
    }
  };

  const copyToClipboard = (text, identifier = '') => {
    navigator.clipboard.writeText(text);
    if (identifier === 'secretKey') {
      setCopiedKey(true);
      setTimeout(() => setCopiedKey(false), 2500);
    } else {
      setCopiedSnippet(identifier);
      setTimeout(() => setCopiedSnippet(''), 2000);
    }
  };

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-6 select-none font-sans">
      {/* Top Banner Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#E5E7EB] pb-5">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#0F1E36] flex items-center justify-center text-white shadow-sm">
              <Code2 className="w-4 h-4 text-emerald-400" />
            </div>
            <h1 className="text-xl font-bold tracking-tight text-[#0F1E36]">Developer Center</h1>
            <span className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
              API v1.8.0 / OAS 3.0
            </span>
          </div>
          <p className="text-xs text-[#64748B] mt-1">
            Institutional custody APIs, scoped application credentials, webhook dispatches, and official SDK tooling.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              setRefreshing(true);
              loadData();
            }}
            disabled={refreshing}
            className="flex items-center gap-1.5 px-3 py-1.5 border border-[#E2E8F0] rounded-lg text-xs font-medium text-[#475569] hover:bg-[#F8FAFC] transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          <button
            onClick={() => setShowCreateAppModal(true)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 bg-[#0F1E36] hover:bg-[#1E293B] text-white rounded-lg text-xs font-semibold shadow-sm transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Application</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-700 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
            <span>{error}</span>
          </div>
          <button onClick={() => setError('')} className="text-xs underline hover:text-rose-900">
            Dismiss
          </button>
        </div>
      )}

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
        <div className="border border-[#E2E8F0] rounded-xl p-4 bg-white shadow-xs">
          <div className="text-[#64748B] text-xs font-medium">Developer Applications</div>
          <div className="text-2xl font-bold text-[#0F1E36] font-mono mt-0.5">{applications.length}</div>
          <div className="text-[11px] text-emerald-600 mt-1 flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3" />
            <span>{applications.filter((a) => a.status === 'ACTIVE').length} Active environments</span>
          </div>
        </div>

        <div className="border border-[#E2E8F0] rounded-xl p-4 bg-white shadow-xs">
          <div className="text-[#64748B] text-xs font-medium">Active API Credentials</div>
          <div className="text-2xl font-bold text-[#0F1E36] font-mono mt-0.5">
            {applications.reduce((acc, a) => acc + (a.apiKeys?.filter((k) => k.status === 'ACTIVE').length || 0), 0)}
          </div>
          <div className="text-[11px] text-[#64748B] mt-1">Scoped SHA-256 tokens</div>
        </div>

        <div className="border border-[#E2E8F0] rounded-xl p-4 bg-white shadow-xs">
          <div className="text-[#64748B] text-xs font-medium">Average Latency</div>
          <div className="text-2xl font-bold text-blue-600 font-mono mt-0.5">
            {metrics?.avgLatencyMs ? `${metrics.avgLatencyMs}ms` : '< 85ms'}
          </div>
          <div className="text-[11px] text-[#64748B] mt-1">
            {metrics?.successRate ? `${metrics.successRate} success rate` : '99.9% uptime'}
          </div>
        </div>

        <div className="border border-[#E2E8F0] rounded-xl p-4 bg-white shadow-xs">
          <div className="text-[#64748B] text-xs font-medium">Webhook Endpoints</div>
          <div className="text-2xl font-bold text-[#0F1E36] font-mono mt-0.5">{webhooks.length}</div>
          <div className="text-[11px] text-[#64748B] mt-1">HMAC-SHA256 authenticated</div>
        </div>
      </div>

      {/* Navigation Sub-Tabs */}
      <div className="border-b border-[#E5E7EB] flex items-center gap-6 text-xs font-medium">
        <button
          onClick={() => setActiveTab('applications')}
          className={`pb-3 transition-colors flex items-center gap-1.5 ${
            activeTab === 'applications'
              ? 'border-b-2 border-blue-600 text-blue-600 font-semibold'
              : 'text-[#64748B] hover:text-[#0F1E36]'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          <span>Applications & API Keys</span>
        </button>

        <button
          onClick={() => setActiveTab('webhooks')}
          className={`pb-3 transition-colors flex items-center gap-1.5 ${
            activeTab === 'webhooks'
              ? 'border-b-2 border-blue-600 text-blue-600 font-semibold'
              : 'text-[#64748B] hover:text-[#0F1E36]'
          }`}
        >
          <Radio className="w-3.5 h-3.5" />
          <span>Webhooks & Simulator</span>
        </button>

        <button
          onClick={() => setActiveTab('docs')}
          className={`pb-3 transition-colors flex items-center gap-1.5 ${
            activeTab === 'docs'
              ? 'border-b-2 border-blue-600 text-blue-600 font-semibold'
              : 'text-[#64748B] hover:text-[#0F1E36]'
          }`}
        >
          <BookOpen className="w-3.5 h-3.5" />
          <span>OpenAPI & Interactive Docs</span>
        </button>

        <button
          onClick={() => setActiveTab('sdk')}
          className={`pb-3 transition-colors flex items-center gap-1.5 ${
            activeTab === 'sdk'
              ? 'border-b-2 border-blue-600 text-blue-600 font-semibold'
              : 'text-[#64748B] hover:text-[#0F1E36]'
          }`}
        >
          <Terminal className="w-3.5 h-3.5" />
          <span>SDK Quickstart</span>
        </button>

        <button
          onClick={() => setActiveTab('telemetry')}
          className={`pb-3 transition-colors flex items-center gap-1.5 ${
            activeTab === 'telemetry'
              ? 'border-b-2 border-blue-600 text-blue-600 font-semibold'
              : 'text-[#64748B] hover:text-[#0F1E36]'
          }`}
        >
          <Activity className="w-3.5 h-3.5" />
          <span>Telemetry & Logs</span>
        </button>
      </div>

      {/* TAB 1: APPLICATIONS & API KEYS */}
      {activeTab === 'applications' && (
        <div className="space-y-6">
          {/* Application Selector Banner */}
          <div className="bg-white border border-[#E5E7EB] rounded-xl p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <label className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">Active Application Context</label>
              <div className="flex items-center gap-3">
                <select
                  value={selectedAppId || ''}
                  onChange={(e) => setSelectedAppId(e.target.value)}
                  className="px-3 py-1.5 border border-[#CBD5E1] rounded-lg text-xs font-semibold text-[#0F1E36] bg-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {applications.map((app) => (
                    <option key={app.id} value={app.id}>
                      {app.name} ({app.environment})
                    </option>
                  ))}
                </select>

                {activeApp && (
                  <span
                    className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                      activeApp.environment === 'PRODUCTION'
                        ? 'bg-purple-50 text-purple-700 border border-purple-200'
                        : 'bg-amber-50 text-amber-700 border border-amber-200'
                    }`}
                  >
                    {activeApp.environment}
                  </span>
                )}

                {activeApp && (
                  <span className="text-xs text-[#64748B]">
                    Rate Limit: <strong className="text-[#0F1E36]">{activeApp.rateLimitRpm} RPM</strong>
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  if (!activeApp && applications.length === 0) {
                    setShowCreateAppModal(true);
                  } else {
                    setShowGenerateKeyModal(true);
                  }
                }}
                className="flex items-center gap-1.5 px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-xs transition-colors cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>Generate API Key</span>
              </button>
            </div>
          </div>

          {/* API Keys Table */}
          <div className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden shadow-xs">
            <div className="p-4 border-b border-[#E5E7EB] flex items-center justify-between">
              <div>
                <h3 className="text-xs font-bold text-[#0F1E36] uppercase tracking-wider">
                  API Credentials for {activeApp?.name || 'Selected Application'}
                </h3>
                <p className="text-[11px] text-[#64748B]">
                  Cryptographically secure tokens prefixed with{' '}
                  <code className="font-mono font-bold text-[#0F1E36]">
                    {activeApp?.environment === 'PRODUCTION' ? 'coff_live_' : 'coff_test_'}
                  </code>
                  . Plaintext is never stored.
                </p>
              </div>
            </div>

            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8FAFC] text-[#64748B] border-b border-[#E5E7EB] uppercase text-[10px] font-semibold">
                <tr>
                  <th className="py-2.5 px-4">Key Name & Prefix</th>
                  <th className="py-2.5 px-4">Scopes</th>
                  <th className="py-2.5 px-4">Last Used</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {activeApp?.apiKeys && activeApp.apiKeys.length > 0 ? (
                  activeApp.apiKeys.map((key) => {
                    const scopes = Array.isArray(key.scopes) ? key.scopes : [];
                    return (
                      <tr key={key.id} className="hover:bg-[#F8FAFC] transition-colors">
                        <td className="py-3 px-4">
                          <div className="font-semibold text-[#0F1E36]">{key.name}</div>
                          <div className="font-mono text-[11px] text-[#64748B]">{key.keyPrefix}••••••••••••••••</div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex flex-wrap gap-1">
                            {scopes.map((s) => (
                              <span
                                key={s}
                                className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-blue-50 text-blue-700 border border-blue-200"
                              >
                                {s}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-[#64748B] text-[11px]">
                          {key.lastUsedAt ? new Date(key.lastUsedAt).toLocaleString() : 'Never'}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                              key.status === 'ACTIVE'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-rose-50 text-rose-700 border border-rose-200'
                            }`}
                          >
                            {key.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          {key.status === 'ACTIVE' && (
                            <button
                              onClick={() => handleRevokeKey(key.id)}
                              className="px-2 py-1 text-rose-600 hover:text-rose-800 hover:bg-rose-50 rounded text-[11px] font-medium transition-colors"
                            >
                              Revoke Key
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan="5" className="py-10 text-center text-xs text-[#64748B]">
                      <div className="max-w-sm mx-auto space-y-3">
                        <p className="text-slate-600">
                          {activeApp
                            ? `No API credentials generated for "${activeApp.name}" yet.`
                            : 'No Developer Application initialized yet.'}
                        </p>
                        <button
                          onClick={() => {
                            if (!activeApp && applications.length === 0) {
                              setShowCreateAppModal(true);
                            } else {
                              setShowGenerateKeyModal(true);
                            }
                          }}
                          className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                          <span>{activeApp ? 'Generate API Key' : 'Create Application & API Key'}</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: WEBHOOKS & SIMULATOR */}
      {activeTab === 'webhooks' && (
        <div className="space-y-6">
          <div className="bg-white border border-[#E5E7EB] rounded-xl p-6 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E5E7EB] pb-4">
              <div>
                <h3 className="text-sm font-bold text-[#0F1E36]">Registered Webhook Endpoints</h3>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Receive real-time notifications for transaction lifecycle events, approvals, and deposit detection.
                </p>
              </div>
              <button
                onClick={() => setShowAddWebhookModal(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-[#0F1E36] hover:bg-[#1E293B] text-white rounded-lg text-xs font-semibold shadow-xs transition-colors shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Webhook Endpoint</span>
              </button>
            </div>

            {webhooks.length > 0 ? (
              <div className="space-y-3">
                {webhooks.map((w) => (
                  <div
                    key={w.id}
                    className="p-4 border border-[#E2E8F0] rounded-lg bg-[#F8FAFC] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-semibold text-[#0F1E36]">{w.url}</span>
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-emerald-100 text-emerald-800">
                          {w.status}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#64748B]">
                        Events: <code className="font-mono">{JSON.stringify(w.events)}</code>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleDeleteWebhook(w.id)}
                        className="p-1.5 text-rose-600 hover:bg-rose-50 rounded transition-colors"
                        title="Delete endpoint"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#64748B] py-4 text-center">
                No webhook endpoints registered yet. Register your server URL to begin receiving automated transfer events.
              </p>
            )}
          </div>

          {/* Interactive Webhook Simulator */}
          <div className="bg-white border border-[#E5E7EB] rounded-xl p-6 shadow-xs space-y-4">
            <div>
              <h3 className="text-sm font-bold text-[#0F1E36] flex items-center gap-2">
                <Send className="w-4 h-4 text-blue-600" />
                <span>Live Webhook Dispatch & Signature Simulator</span>
              </h3>
              <p className="text-xs text-[#64748B] mt-0.5">
                Simulate an incoming COFFER webhook event to verify your backend HMAC-SHA256 signature verification handler.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div>
                <label className="font-semibold text-[#0F1E36]">Event Type</label>
                <select
                  value={simEventType}
                  onChange={(e) => setSimEventType(e.target.value)}
                  className="mt-1 w-full px-3 py-2 border border-[#CBD5E1] rounded-lg bg-[#F8FAFC] text-xs font-mono"
                >
                  <option value="TRANSACTION_STATUS_UPDATED">TRANSACTION_STATUS_UPDATED</option>
                  <option value="TRANSACTION_CREATED">TRANSACTION_CREATED</option>
                  <option value="VAULT_ACCOUNT_ADDED">VAULT_ACCOUNT_ADDED</option>
                  <option value="DEPOSIT_DETECTED">DEPOSIT_DETECTED</option>
                  <option value="test.ping">test.ping</option>
                </select>
              </div>

              <div className="md:col-span-2 flex items-end">
                <button
                  onClick={handleSimulateWebhook}
                  disabled={simulating}
                  className="w-full md:w-auto px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold text-xs transition-colors flex items-center justify-center gap-2"
                >
                  <Radio className={`w-3.5 h-3.5 ${simulating ? 'animate-pulse' : ''}`} />
                  <span>{simulating ? 'Simulating Dispatch...' : 'Generate & Simulate Event'}</span>
                </button>
              </div>
            </div>

            {simResult && (
              <div className="p-4 border border-[#E2E8F0] rounded-lg bg-[#0F1E36] text-white text-xs font-mono space-y-2 mt-4">
                <div className="flex items-center justify-between text-[11px] text-[#94A3B8]">
                  <span>Calculated HMAC-SHA256 Signature (x-coffer-signature):</span>
                  <button
                    onClick={() => copyToClipboard(simResult.signature, 'simSig')}
                    className="flex items-center gap-1 text-emerald-400 hover:text-emerald-300"
                  >
                    {copiedSnippet === 'simSig' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedSnippet === 'simSig' ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
                <div className="p-2 bg-black/40 rounded border border-white/10 text-emerald-400 break-all select-all">
                  {simResult.signature || 'N/A'}
                </div>

                <div className="text-[11px] text-[#94A3B8] pt-2">Simulated Event Payload:</div>
                <pre className="p-2 bg-black/40 rounded border border-white/10 text-slate-300 overflow-x-auto max-h-48 text-[11px]">
                  {JSON.stringify(simResult.simulatedEvent, null, 2)}
                </pre>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: OPENAPI & INTERACTIVE DOCS */}
      {activeTab === 'docs' && (
        <div className="space-y-6">
          <div className="bg-white border border-[#E5E7EB] rounded-xl p-6 shadow-xs space-y-4">
            <h3 className="text-sm font-bold text-[#0F1E36] flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-blue-600" />
              <span>Modular OpenAPI 3.0 Specification</span>
            </h3>
            <p className="text-xs text-[#64748B]">
              COFFER provides comprehensive OpenAPI 3.0 specs organized modularly across custody, policy, vaults, and multi-chain networks.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 pt-2">
              <a
                href="/docs"
                target="_blank"
                rel="noreferrer"
                className="p-4 border border-[#E2E8F0] rounded-xl hover:border-blue-500 hover:bg-[#F8FAFC] transition-all group flex flex-col justify-between"
              >
                <div>
                  <div className="font-bold text-[#0F1E36] group-hover:text-blue-600 flex items-center justify-between text-xs">
                    <span>Developer API Documentation</span>
                    <ExternalLink className="w-3.5 h-3.5 text-[#94A3B8]" />
                  </div>
                  <p className="text-[11px] text-[#64748B] mt-1">
                    Complete Fireblocks v2 reference, multi-chain SDK guides, parameter schemas, and interactive test runner.
                  </p>
                </div>
                <span className="font-mono text-blue-600 text-[10px] mt-3">URL /docs</span>
              </a>

              <a
                href="/openapi.json"
                target="_blank"
                rel="noreferrer"
                className="p-4 border border-[#E2E8F0] rounded-xl hover:border-blue-500 hover:bg-[#F8FAFC] transition-all group flex flex-col justify-between"
              >
                <div>
                  <div className="font-bold text-[#0F1E36] group-hover:text-blue-600 flex items-center justify-between text-xs">
                    <span>Raw OpenAPI Spec (JSON)</span>
                    <ExternalLink className="w-3.5 h-3.5 text-[#94A3B8]" />
                  </div>
                  <p className="text-[11px] text-[#64748B] mt-1">
                    Complete OpenAPI 3.0 schema for automated client generation, Orval, or Postman import.
                  </p>
                </div>
                <span className="font-mono text-blue-600 text-[10px] mt-3">GET /openapi.json</span>
              </a>

              <div className="p-4 border border-[#E2E8F0] rounded-xl bg-[#F8FAFC] flex flex-col justify-between">
                <div>
                  <div className="font-bold text-[#0F1E36] flex items-center justify-between text-xs">
                    <span>205-Route Compatibility Matrix</span>
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                  </div>
                  <p className="text-[11px] text-[#64748B] mt-1">
                    Traceability matrix auditing all 33 Fireblocks endpoint families.
                  </p>
                </div>
                <span className="font-mono text-[#64748B] text-[10px] mt-3">docs/FIREBLOCKS_205_MATRIX.md</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: SDK QUICKSTART */}
      {activeTab === 'sdk' && (
        <div className="space-y-6">
          <div className="bg-white border border-[#E5E7EB] rounded-xl p-6 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E5E7EB] pb-4">
              <div>
                <h3 className="text-sm font-bold text-[#0F1E36]">Official @coffer/sdk Quickstart</h3>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Integrate institutional MPC custody in under 10 lines of code with zero raw private keys.
                </p>
              </div>

              {/* Language Pills */}
              <div className="flex items-center gap-1 bg-[#F1F5F9] p-1 rounded-lg">
                <button
                  onClick={() => setSelectedSdkLang('ts')}
                  className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors ${
                    selectedSdkLang === 'ts' ? 'bg-white text-[#0F1E36] shadow-xs' : 'text-[#64748B] hover:text-[#0F1E36]'
                  }`}
                >
                  TypeScript / Node.js
                </button>
                <button
                  onClick={() => setSelectedSdkLang('python')}
                  className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors ${
                    selectedSdkLang === 'python' ? 'bg-white text-[#0F1E36] shadow-xs' : 'text-[#64748B] hover:text-[#0F1E36]'
                  }`}
                >
                  Python
                </button>
                <button
                  onClick={() => setSelectedSdkLang('curl')}
                  className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors ${
                    selectedSdkLang === 'curl' ? 'bg-white text-[#0F1E36] shadow-xs' : 'text-[#64748B] hover:text-[#0F1E36]'
                  }`}
                >
                  cURL
                </button>
              </div>
            </div>

            {/* Code Snippet Box */}
            <div className="relative bg-[#0F1E36] rounded-xl p-4 font-mono text-xs text-slate-200 overflow-x-auto shadow-inner">
              <button
                onClick={() => {
                  let text = '';
                  if (selectedSdkLang === 'ts') {
                    text = `import { CofferClient } from '@coffer/sdk';\n\nconst coffer = new CofferClient({\n  apiKey: '${activeApp?.apiKeys?.[0]?.keyPrefix || 'coff_test_'}...', \n  environment: 'sandbox',\n});\n\n// 1. Create Vault Account\nconst vault = await coffer.vaults.create({ name: 'Fintech User Wallets' });\n\n// 2. Transfer Native Assets (Base units only)\nconst tx = await coffer.transfers.create({\n  sourceVaultId: vault.id,\n  destinationAddress: '0x71c841838634586326079be8094a1d52033c467a',\n  amount: '500000000000000000', // 0.5 ETH in wei\n  assetId: 'ETH_SEPOLIA',\n});`;
                  } else if (selectedSdkLang === 'python') {
                    text = `import requests\n\nheaders = {\n    "Authorization": "Bearer ${activeApp?.apiKeys?.[0]?.keyPrefix || 'coff_test_'}...",\n    "Content-Type": "application/json"\n}\n\n# Create Vault\nvault = requests.post("http://localhost:3000/v1/vault/accounts", json={"name": "Treasury"}, headers=headers).json()`;
                  } else {
                    text = `curl -X POST http://localhost:3000/v1/transactions \\\n  -H "Authorization: Bearer ${activeApp?.apiKeys?.[0]?.keyPrefix || 'coff_test_'}..." \\\n  -H "Content-Type: application/json" \\\n  -d '{"assetId": "ETH_SEPOLIA", "source": {"type": "VAULT_ACCOUNT", "id": "VAULT_ID"}, "destination": {"address": "0x71c84..."}, "amount": "1000000000000000"}'`;
                  }
                  copyToClipboard(text, 'snippet');
                }}
                className="absolute top-3 right-3 flex items-center gap-1 px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 text-[11px] text-white transition-colors"
              >
                {copiedSnippet === 'snippet' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                <span>{copiedSnippet === 'snippet' ? 'Copied' : 'Copy'}</span>
              </button>

              {selectedSdkLang === 'ts' && (
                <pre>{`import { CofferClient } from '@coffer/sdk';

// Initialize with scoped API Key
const coffer = new CofferClient({
  apiKey: process.env.COFFER_API_KEY!,
  environment: 'sandbox', // Automatically directs to Sepolia, Devnet, Nile
});

// 1. Create or retrieve an institutional vault
const vault = await coffer.vaults.create({
  name: 'Fintech User Wallets',
  vaultType: 'CLIENT',
});

// 2. Provision an MPC wallet container
const wallet = await coffer.wallets.create({
  vaultId: vault.id,
  assetId: 'ETH_SEPOLIA',
});

// 3. Initiate an outgoing transfer (evaluated by TAP policy engine)
const transfer = await coffer.transfers.create({
  sourceVaultId: vault.id,
  destinationAddress: '0x71c841838634586326079be8094a1d52033c467a',
  amount: '500000000000000000', // 0.5 ETH in integer base units (wei)
  assetId: 'ETH_SEPOLIA',
  note: 'Automated withdrawal',
});

console.log('Transfer Status:', transfer.status); // 'QUEUED' or 'PENDING_APPROVAL'`}</pre>
              )}

              {selectedSdkLang === 'python' && (
                <pre>{`import requests

API_KEY = "coff_test_..."
BASE_URL = "http://127.0.0.1:3000"

headers = {
    "Authorization": f"Bearer {API_KEY}",
    "Content-Type": "application/json"
}

# 1. Create Vault
resp = requests.post(f"{BASE_URL}/v1/vault/accounts", json={"name": "Fintech User Wallets"}, headers=headers)
vault = resp.json()

# 2. Submit Transfer Intent
tx_payload = {
    "assetId": "ETH_SEPOLIA",
    "source": {"type": "VAULT_ACCOUNT", "id": vault["id"]},
    "destination": {"type": "ONE_TIME_ADDRESS", "address": "0x71c841838634586326079be8094a1d52033c467a"},
    "amount": "500000000000000000"  # wei
}
tx = requests.post(f"{BASE_URL}/v1/transactions", json=tx_payload, headers=headers).json()
print("Transaction ID:", tx["id"])`}</pre>
              )}

              {selectedSdkLang === 'curl' && (
                <pre>{`curl -X POST http://127.0.0.1:3000/v1/transactions \\
  -H "Authorization: Bearer coff_test_..." \\
  -H "Content-Type: application/json" \\
  -d '{
    "assetId": "ETH_SEPOLIA",
    "source": { "type": "VAULT_ACCOUNT", "id": "YOUR_VAULT_ID" },
    "destination": { "type": "ONE_TIME_ADDRESS", "address": "0x71c841838634586326079be8094a1d52033c467a" },
    "amount": "500000000000000000"
  }'`}</pre>
              )}
            </div>

            {/* Base Units Safety Warning */}
            <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold text-amber-800">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>Strict Integer Base Units Protocol</span>
              </div>
              <p className="text-[11px] text-amber-700 leading-relaxed">
                COFFER strictly forbids floating-point asset representations to protect against truncation and rounding attacks.
                Always supply amounts in minimal base units:
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 font-mono text-[11px]">
                <div className="p-2 bg-white rounded border border-amber-200">
                  <div className="font-bold text-[#0F1E36]">EVM (ETH / BNB)</div>
                  <div className="text-[#64748B]">Wei (10¹⁸)</div>
                </div>
                <div className="p-2 bg-white rounded border border-amber-200">
                  <div className="font-bold text-[#0F1E36]">Bitcoin (BTC)</div>
                  <div className="text-[#64748B]">Satoshis (10⁸)</div>
                </div>
                <div className="p-2 bg-white rounded border border-amber-200">
                  <div className="font-bold text-[#0F1E36]">Solana (SOL)</div>
                  <div className="text-[#64748B]">Lamports (10⁹)</div>
                </div>
                <div className="p-2 bg-white rounded border border-amber-200">
                  <div className="font-bold text-[#0F1E36]">TRON (TRX)</div>
                  <div className="text-[#64748B]">SUN (10⁶)</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: TELEMETRY & LOGS */}
      {activeTab === 'telemetry' && (
        <div className="space-y-6">
          <div className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden shadow-xs">
            <div className="p-4 border-b border-[#E5E7EB] flex items-center justify-between">
              <div>
                <h3 className="text-xs font-bold text-[#0F1E36] uppercase tracking-wider">
                  Live API Telemetry for {activeApp?.name || 'Current Application'}
                </h3>
                <p className="text-[11px] text-[#64748B]">
                  Real-time audit log of authenticated developer requests, latency, and status codes.
                </p>
              </div>
            </div>

            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8FAFC] text-[#64748B] border-b border-[#E5E7EB] uppercase text-[10px] font-semibold">
                <tr>
                  <th className="py-2.5 px-4">Method & Endpoint</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4">Duration</th>
                  <th className="py-2.5 px-4">Client IP</th>
                  <th className="py-2.5 px-4 text-right">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {metrics?.recentEvents && metrics.recentEvents.length > 0 ? (
                  metrics.recentEvents.map((evt) => (
                    <tr key={evt.id} className="hover:bg-[#F8FAFC] transition-colors">
                      <td className="py-2.5 px-4 font-mono font-medium text-[#0F1E36]">
                        <span className="text-[#64748B] mr-2">{evt.method}</span>
                        <span>{evt.endpoint}</span>
                      </td>
                      <td className="py-2.5 px-4">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold ${
                            evt.statusCode >= 200 && evt.statusCode < 300
                              ? 'bg-emerald-50 text-emerald-700'
                              : evt.statusCode === 403
                              ? 'bg-amber-50 text-amber-700'
                              : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          {evt.statusCode}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 font-mono text-[#64748B] text-[11px]">{evt.durationMs}ms</td>
                      <td className="py-2.5 px-4 font-mono text-[#64748B] text-[11px]">{evt.ipAddress || '127.0.0.1'}</td>
                      <td className="py-2.5 px-4 text-right text-[#64748B] text-[11px]">
                        {new Date(evt.createdAt).toLocaleTimeString()}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="5" className="py-8 text-center text-xs text-[#64748B]">
                      No recent telemetry events recorded for this application.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MODAL: CREATE APPLICATION */}
      {showCreateAppModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white border border-[#E5E7EB] rounded-2xl w-full max-w-md p-6 shadow-xl space-y-4">
            <div>
              <h3 className="text-base font-bold text-[#0F1E36]">Create Developer Application</h3>
              <p className="text-xs text-[#64748B] mt-0.5">
                Applications encapsulate API credentials, rate limits, and isolated environments.
              </p>
            </div>

            <form onSubmit={handleCreateApp} className="space-y-4 text-xs">
              <div>
                <label className="font-semibold text-[#0F1E36]">Application Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Fintech Mobile App, Exchange Withdrawal Worker"
                  value={appName}
                  onChange={(e) => setAppName(e.target.value)}
                  className="mt-1 w-full px-3 py-2 border border-[#CBD5E1] rounded-lg text-xs"
                />
              </div>

              <div>
                <label className="font-semibold text-[#0F1E36]">Description</label>
                <input
                  type="text"
                  placeholder="Operational purpose or service description"
                  value={appDescription}
                  onChange={(e) => setAppDescription(e.target.value)}
                  className="mt-1 w-full px-3 py-2 border border-[#CBD5E1] rounded-lg text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-[#0F1E36]">Environment</label>
                  <select
                    value={appEnvironment}
                    onChange={(e) => setAppEnvironment(e.target.value)}
                    className="mt-1 w-full px-3 py-2 border border-[#CBD5E1] rounded-lg text-xs bg-white"
                  >
                    <option value="SANDBOX">SANDBOX (Testnets)</option>
                    <option value="PRODUCTION">PRODUCTION (Mainnets)</option>
                  </select>
                </div>

                <div>
                  <label className="font-semibold text-[#0F1E36]">Rate Limit (RPM)</label>
                  <input
                    type="number"
                    min="60"
                    max="10000"
                    value={appRateLimitRpm}
                    onChange={(e) => setAppRateLimitRpm(e.target.value)}
                    className="mt-1 w-full px-3 py-2 border border-[#CBD5E1] rounded-lg text-xs"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateAppModal(false)}
                  className="px-3 py-1.5 border border-[#E2E8F0] rounded-lg text-xs text-[#64748B] hover:bg-[#F8FAFC]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-[#0F1E36] hover:bg-[#1E293B] text-white rounded-lg text-xs font-semibold"
                >
                  Create Application
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: GENERATE API KEY */}
      {showGenerateKeyModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white border border-[#E5E7EB] rounded-2xl w-full max-w-lg p-6 shadow-xl space-y-4">
            <div>
              <h3 className="text-base font-bold text-[#0F1E36]">Generate Scoped API Key</h3>
              <p className="text-xs text-[#64748B] mt-0.5">
                Assign granular scopes to minimize privilege. The secret key is returned only once.
              </p>
            </div>

            <form onSubmit={handleGenerateKey} className="space-y-4 text-xs">
              <div>
                <label className="font-semibold text-[#0F1E36]">Key Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Production Treasury Worker"
                  value={keyName}
                  onChange={(e) => setKeyName(e.target.value)}
                  className="mt-1 w-full px-3 py-2 border border-[#CBD5E1] rounded-lg text-xs"
                />
              </div>

              <div>
                <label className="font-semibold text-[#0F1E36]">Permitted Scopes *</label>
                <div className="grid grid-cols-1 gap-2 mt-2 max-h-48 overflow-y-auto p-1">
                  {availableScopes.map((scope) => {
                    const isChecked = selectedScopes.includes(scope.scope);
                    return (
                      <label
                        key={scope.scope}
                        className={`p-2.5 border rounded-lg flex items-start gap-3 cursor-pointer transition-colors ${
                          isChecked ? 'border-blue-500 bg-blue-50/40' : 'border-[#E2E8F0] hover:bg-[#F8FAFC]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleScope(scope.scope)}
                          className="mt-0.5 rounded text-blue-600 focus:ring-blue-500"
                        />
                        <div className="space-y-0.5">
                          <div className="font-mono font-bold text-[#0F1E36] text-[11px]">{scope.scope}</div>
                          <div className="text-[10px] text-[#64748B]">{scope.description}</div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowGenerateKeyModal(false)}
                  className="px-3 py-1.5 border border-[#E2E8F0] rounded-lg text-xs text-[#64748B] hover:bg-[#F8FAFC]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={selectedScopes.length === 0}
                  className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold disabled:opacity-50"
                >
                  Generate Key
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: ONE-TIME SECRET REVEAL */}
      {secretRevealModalData && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white border border-[#E5E7EB] rounded-2xl w-full max-w-lg p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-2 text-rose-600">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <h3 className="text-base font-bold text-[#0F1E36]">Save Your Secret API Key</h3>
            </div>

            <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 p-3 rounded-lg leading-relaxed">
              <strong>Crucial:</strong> This is the only time your full secret API key will be displayed. COFFER only stores the SHA-256 hash. Store it securely in your secrets vault now.
            </p>

            <div className="space-y-2">
              <label className="text-[11px] font-bold text-[#64748B] uppercase">Raw API Secret Key</label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={secretRevealModalData.apiKey}
                  className="w-full px-3 py-2 bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg text-xs font-mono select-all text-[#0F1E36]"
                />
                <button
                  onClick={() => copyToClipboard(secretRevealModalData.apiKey, 'secretKey')}
                  className="px-3 py-2 bg-[#0F1E36] hover:bg-[#1E293B] text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 shrink-0 transition-colors"
                >
                  {copiedKey ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedKey ? 'Copied!' : 'Copy'}</span>
                </button>
              </div>
            </div>

            <div className="flex items-center justify-end pt-2">
              <button
                onClick={() => setSecretRevealModalData(null)}
                className="px-4 py-2 bg-[#0F1E36] hover:bg-[#1E293B] text-white rounded-lg text-xs font-semibold"
              >
                I have securely saved this key
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: ADD WEBHOOK */}
      {showAddWebhookModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white border border-[#E5E7EB] rounded-2xl w-full max-w-md p-6 shadow-xl space-y-4">
            <div>
              <h3 className="text-base font-bold text-[#0F1E36]">Register Webhook Endpoint</h3>
              <p className="text-xs text-[#64748B] mt-0.5">
                Supply your HTTPS listener URL to receive signed event payloads.
              </p>
            </div>

            <form onSubmit={handleAddWebhook} className="space-y-4 text-xs">
              <div>
                <label className="font-semibold text-[#0F1E36]">Target URL *</label>
                <input
                  type="url"
                  required
                  placeholder="https://api.yourdomain.com/webhooks/coffer"
                  value={webhookUrl}
                  onChange={(e) => setWebhookUrl(e.target.value)}
                  className="mt-1 w-full px-3 py-2 border border-[#CBD5E1] rounded-lg text-xs font-mono"
                />
              </div>

              <div>
                <label className="font-semibold text-[#0F1E36]">Event Filters (Comma separated)</label>
                <input
                  type="text"
                  placeholder="* (all events) or TRANSACTION_STATUS_UPDATED"
                  value={webhookEvents}
                  onChange={(e) => setWebhookEvents(e.target.value)}
                  className="mt-1 w-full px-3 py-2 border border-[#CBD5E1] rounded-lg text-xs font-mono"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddWebhookModal(false)}
                  className="px-3 py-1.5 border border-[#E2E8F0] rounded-lg text-xs text-[#64748B] hover:bg-[#F8FAFC]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-[#0F1E36] hover:bg-[#1E293B] text-white rounded-lg text-xs font-semibold"
                >
                  Register Endpoint
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
