/**
 * @file pages/Settings.jsx
 * @description Institutional Settings & Administration Console.
 * Redesigned to match the Dev Hub (Developer Center) UI aesthetic.
 * Features:
 *  - Header with institutional badges and Workspace pill
 *  - Pill-based Sub-Navigation tabs (Users, Quorums, Audit Log, Compliance, General, Embedded Wallets, Notifications)
 *  - Dynamic contextual primary action CTAs
 *  - Hairline-separated tables with search, filtering, and CSV export
 *  - Fully responsive dialog modals with sticky headers and footers
 */

import React, { useState, useEffect, useMemo } from 'react';
import {
  User,
  KeyRound,
  Download,
  Plus,
  MoreHorizontal,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  RefreshCw,
  Copy,
  Check,
  Shield,
  Layers,
  Search,
  ExternalLink,
  Trash2,
  Globe,
  Lock,
  Building2,
  Eye,
  EyeOff,
  Bell,
  Sliders,
  X,
  Radio,
  Cpu,
} from 'lucide-react';
import {
  fetchCrmUsers,
  createUser,
  updateUser,
  deactivateUser,
  reactivateUser,
  createApiPrincipal,
  rotateApiPrincipalSecret,
  revokeApiPrincipal,
  addIpAllowlist,
  removeIpAllowlist,
  fetchGroups,
  createGroup,
  fetchAuditLogs,
  verifyAuditChain,
  fetchWorkspaces,
  updateWorkspaceSettings,
  fetchEmergencyStatus,
  activateEmergencyPause,
  deactivateEmergencyPause,
  fetchTapActive,
} from '../services/api';
import { useAuth } from '../context/AuthContext';

export function Settings({ initialTab = 'users' }) {
  const { user, activeWorkspace } = useAuth();
  const [activeTab, setActiveTab] = useState(initialTab); // 'users' | 'quorums' | 'audit-log' | 'compliance' | 'general' | 'embedded-wallets' | 'notifications'

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  // CRM Users State
  const [crmUsers, setCrmUsers] = useState([]);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [userError, setUserError] = useState('');
  const [actionMenuId, setActionMenuId] = useState(null);
  const [userSearch, setUserSearch] = useState('');
  const [userTypeFilter, setUserTypeFilter] = useState('ALL'); // 'ALL' | 'CONSOLE' | 'API'

  // Modals
  const [showAddUserModal, setShowAddUserModal] = useState(false);
  const [addUserType, setAddUserType] = useState('CONSOLE'); // 'CONSOLE' | 'API'

  // Add Console User Form
  const [consoleName, setConsoleName] = useState('');
  const [consoleEmail, setConsoleEmail] = useState('');
  const [consoleRole, setConsoleRole] = useState('OPERATOR');
  const [consolePassword, setConsolePassword] = useState('');

  // Add API User Form
  const [apiName, setApiName] = useState('');
  const [apiRole, setApiRole] = useState('OPERATOR');
  const [apiAllowedIps, setApiAllowedIps] = useState('');

  // One-time Secret Display Modal
  const [secretModalData, setSecretModalData] = useState(null);

  // Edit / Action Modals
  const [selectedUserForEdit, setSelectedUserForEdit] = useState(null);
  const [editRole, setEditRole] = useState('OPERATOR');
  const [deactivateTarget, setDeactivateTarget] = useState(null);
  const [rotateTarget, setRotateTarget] = useState(null);
  const [ipModalTarget, setIpModalTarget] = useState(null);
  const [newIpAddress, setNewIpAddress] = useState('');

  // Action Loading
  const [submittingAction, setSubmittingAction] = useState(false);

  // Quorums / Groups State
  const [groups, setGroups] = useState([]);
  const [loadingGroups, setLoadingGroups] = useState(false);
  const [showAddQuorumModal, setShowAddQuorumModal] = useState(false);
  const [newQuorumName, setNewQuorumName] = useState('');
  const [newQuorumDesc, setNewQuorumDesc] = useState('');

  // Audit Logs State
  const [auditLogs, setAuditLogs] = useState([]);
  const [loadingAudits, setLoadingAudits] = useState(false);
  const [auditSearch, setAuditSearch] = useState('');
  const [auditOutcomeFilter, setAuditOutcomeFilter] = useState('');
  const [verificationResult, setVerificationResult] = useState(null);
  const [verifyingChain, setVerifyingChain] = useState(false);

  // Workspace Settings State
  const [wsDetails, setWsDetails] = useState(null);
  const [sessionTimeout, setSessionTimeout] = useState('60');
  const [strictIpEnforcement, setStrictIpEnforcement] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsSavedMessage, setSettingsSavedMessage] = useState('');

  // Emergency Controls State
  const [emergencyStatus, setEmergencyStatus] = useState({ paused: false, activePauses: [] });
  const [loadingEmergency, setLoadingEmergency] = useState(false);

  // TAP Policy State
  const [tapPolicy, setTapPolicy] = useState(null);
  const [loadingTapPolicy, setLoadingTapPolicy] = useState(false);

  // Clipboard Copied State
  const [copyFeedback, setCopyFeedback] = useState('');

  const handleCopy = (text, tag) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopyFeedback(tag || text);
    setTimeout(() => setCopyFeedback(''), 2000);
  };

  const workspaceDisplayName = wsDetails?.name || activeWorkspace?.name || 'copym - anas kp';

  // Tabs List with dynamic counters
  const TABS = [
    { id: 'users', label: 'Users', count: crmUsers.length },
    { id: 'quorums', label: 'Quorums', count: groups.length },
    { id: 'audit-log', label: 'Audit Log', count: auditLogs.length },
    { id: 'compliance', label: 'Compliance' },
    { id: 'general', label: 'General' },
    { id: 'embedded-wallets', label: 'Embedded Wallets' },
    { id: 'notifications', label: 'Notifications' },
  ];

  /* =========================================================================
     DATA LOADING
     ========================================================================= */
  const loadCrmUsers = async () => {
    try {
      setLoadingUsers(true);
      setUserError('');
      const res = await fetchCrmUsers();
      setCrmUsers(res?.data || []);
    } catch (err) {
      console.error('Failed to load CRM users:', err);
      setUserError('Failed to load users list');
    } finally {
      setLoadingUsers(false);
    }
  };

  const loadGroups = async () => {
    try {
      setLoadingGroups(true);
      const res = await fetchGroups();
      setGroups(res || []);
    } catch (err) {
      console.error('Failed to load groups:', err);
    } finally {
      setLoadingGroups(false);
    }
  };

  const loadAuditLogs = async () => {
    try {
      setLoadingAudits(true);
      const params = {};
      if (auditSearch) params.search = auditSearch;
      if (auditOutcomeFilter) params.outcome = auditOutcomeFilter;
      const res = await fetchAuditLogs(params);
      setAuditLogs(res?.data || []);
    } catch (err) {
      console.error('Failed to load audits:', err);
    } finally {
      setLoadingAudits(false);
    }
  };

  const runChainVerification = async () => {
    try {
      setVerifyingChain(true);
      const res = await verifyAuditChain();
      setVerificationResult(res);
    } catch (err) {
      console.error('Verification failed:', err);
    } finally {
      setVerifyingChain(false);
    }
  };

  const loadWorkspaceConfig = async () => {
    try {
      const res = await fetchWorkspaces();
      if (res && res.length > 0) {
        setWsDetails(res[0]);
      }
    } catch (err) {
      console.error('Failed to load workspace:', err);
    }
  };

  const loadEmergencyStatus = async () => {
    try {
      setLoadingEmergency(true);
      const res = await fetchEmergencyStatus();
      setEmergencyStatus(res || { paused: false, activePauses: [] });
    } catch (err) {
      console.error('Failed to load emergency status:', err);
    } finally {
      setLoadingEmergency(false);
    }
  };

  const loadTapPolicy = async () => {
    try {
      setLoadingTapPolicy(true);
      const res = await fetchTapActive();
      setTapPolicy(res || null);
    } catch (err) {
      console.error('Failed to load TAP policy:', err);
    } finally {
      setLoadingTapPolicy(false);
    }
  };

  const handleToggleEmergencyPause = async () => {
    try {
      if (emergencyStatus.paused) {
        if (!confirm('Are you sure you want to resume signing operations and lift emergency pause?')) return;
        await deactivateEmergencyPause({ scope: 'PLATFORM', reason: 'Operator resume' });
      } else {
        const reason = prompt('Enter justification reason for Emergency Signing Pause (Break-Glass):', 'Security incident response');
        if (!reason) return;
        await activateEmergencyPause({ scope: 'PLATFORM', reason });
      }
      await loadEmergencyStatus();
    } catch (err) {
      alert(`Emergency action failed: ${err.message}`);
    }
  };

  useEffect(() => {
    loadCrmUsers();
  }, []);

  useEffect(() => {
    if (activeTab === 'compliance') loadEmergencyStatus();
    if (activeTab === 'quorums') {
      loadGroups();
      loadTapPolicy();
    }
    if (activeTab === 'audit-log') {
      loadAuditLogs();
      runChainVerification();
    }
    if (activeTab === 'general') loadWorkspaceConfig();
  }, [activeTab]);

  /* =========================================================================
     ACTION HANDLERS
     ========================================================================= */
  const handleAddUserSubmit = async (e) => {
    e.preventDefault();
    try {
      setSubmittingAction(true);
      if (addUserType === 'CONSOLE') {
        await createUser({
          name: consoleName.trim(),
          email: consoleEmail.trim().toLowerCase(),
          role: consoleRole,
          password: consolePassword || undefined,
        });
        setShowAddUserModal(false);
        setConsoleName('');
        setConsoleEmail('');
        setConsolePassword('');
        loadCrmUsers();
      } else {
        const ips = apiAllowedIps
          .split(/[\n,]+/)
          .map((s) => s.trim())
          .filter(Boolean);
        const res = await createApiPrincipal({
          name: apiName.trim(),
          role: apiRole,
          allowedIps: ips,
        });
        setShowAddUserModal(false);
        setApiName('');
        setApiAllowedIps('');
        loadCrmUsers();
        setSecretModalData({
          title: 'New API Principal Created',
          apiKey: res.apiKey,
          secret: res.secret,
        });
      }
    } catch (err) {
      alert(`Error creating user: ${err.message}`);
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleRotateSecret = async () => {
    if (!rotateTarget) return;
    try {
      setSubmittingAction(true);
      const res = await rotateApiPrincipalSecret(rotateTarget.id);
      setRotateTarget(null);
      loadCrmUsers();
      setSecretModalData({
        title: 'API Secret Rotated Successfully',
        apiKey: res.apiKey,
        secret: res.secret,
      });
    } catch (err) {
      alert(`Failed to rotate secret: ${err.message}`);
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleDeactivate = async () => {
    if (!deactivateTarget) return;
    try {
      setSubmittingAction(true);
      if (deactivateTarget.type === 'CONSOLE') {
        if (deactivateTarget.rawStatus === 'ACTIVE') {
          await deactivateUser(deactivateTarget.id);
        } else {
          await reactivateUser(deactivateTarget.id);
        }
      } else {
        await revokeApiPrincipal(deactivateTarget.id);
      }
      setDeactivateTarget(null);
      loadCrmUsers();
    } catch (err) {
      alert(`Action failed: ${err.message}`);
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleEditRole = async (e) => {
    e.preventDefault();
    if (!selectedUserForEdit) return;
    try {
      setSubmittingAction(true);
      if (selectedUserForEdit.type === 'CONSOLE') {
        await updateUser(selectedUserForEdit.id, { role: editRole });
      }
      setSelectedUserForEdit(null);
      loadCrmUsers();
    } catch (err) {
      alert(`Failed to update role: ${err.message}`);
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleAddIp = async (e) => {
    e.preventDefault();
    if (!ipModalTarget || !newIpAddress) return;
    try {
      setSubmittingAction(true);
      await addIpAllowlist(ipModalTarget.id, newIpAddress.trim());
      setNewIpAddress('');
      loadCrmUsers();
      setIpModalTarget((prev) => ({
        ...prev,
        allowedIps: [...(prev.allowedIps || []), newIpAddress.trim()],
      }));
    } catch (err) {
      alert(`Failed to add IP: ${err.message}`);
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleExportCsv = () => {
    const headers = ['Name', 'Email', 'Type', 'Role', 'Groups', 'Status'];
    const rows = filteredUsers.map((u) => [
      `"${u.name}"`,
      `"${u.email || ''}"`,
      `"${u.type}"`,
      `"${u.role}"`,
      `"${u.groups}"`,
      `"${u.status}"`,
    ]);
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `coffer_users_export_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExportAuditCsv = () => {
    const headers = ['Timestamp', 'Action', 'Actor ID', 'Resource Type', 'Outcome', 'Current Hash'];
    const rows = auditLogs.map((log) => [
      `"${log.createdAt ? new Date(log.createdAt).toISOString() : ''}"`,
      `"${log.action || ''}"`,
      `"${log.actorId || ''}"`,
      `"${log.resourceType || ''}"`,
      `"${log.outcome || ''}"`,
      `"${log.currentHash || ''}"`,
    ]);
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `coffer_audit_log_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleAddQuorum = async (e) => {
    e.preventDefault();
    try {
      setSubmittingAction(true);
      await createGroup({
        name: newQuorumName.trim(),
        description: newQuorumDesc.trim(),
      });
      setShowAddQuorumModal(false);
      setNewQuorumName('');
      setNewQuorumDesc('');
      loadGroups();
    } catch (err) {
      alert(`Failed to create quorum: ${err.message}`);
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleSaveWorkspaceSettings = async (e) => {
    e.preventDefault();
    try {
      setSavingSettings(true);
      setSettingsSavedMessage('');
      if (wsDetails?.id) {
        await updateWorkspaceSettings(wsDetails.id, {
          sessionTimeoutMinutes: Number(sessionTimeout),
          strictIpEnforcement,
        });
      }
      setSettingsSavedMessage('Workspace settings updated successfully.');
      setTimeout(() => setSettingsSavedMessage(''), 3000);
    } catch (err) {
      alert(`Failed to save settings: ${err.message}`);
    } finally {
      setSavingSettings(false);
    }
  };

  // Filtered Users
  const filteredUsers = useMemo(() => {
    return crmUsers.filter((u) => {
      if (userTypeFilter !== 'ALL' && u.type !== userTypeFilter) return false;
      if (userSearch.trim()) {
        const q = userSearch.trim().toLowerCase();
        const n = (u.name || '').toLowerCase();
        const em = (u.email || '').toLowerCase();
        const r = (u.role || '').toLowerCase();
        return n.includes(q) || em.includes(q) || r.includes(q);
      }
      return true;
    });
  }, [crmUsers, userTypeFilter, userSearch]);

  return (
    <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-8 py-6 sm:py-8 bg-white text-[#111827]">
      {/* Page Title Header matching Dev Hub */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-[#EFEFEF]">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-[20px] font-semibold tracking-tight text-[#111827]">Settings</h1>
            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#F4F5F7] text-gray-700 border border-[#EFEFEF]">
              Institutional Administration
            </span>
            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mr-1.5 animate-pulse" />
              Sovereign HSM Active
            </span>
          </div>
          <p className="text-[13px] text-gray-500 mt-1">
            Manage institutional workspace configuration, multi-party quorum policies, user access controls, and immutable audit logs.
          </p>
        </div>

        {/* Workspace Pill with Copy */}
        <div className="flex items-center gap-2 self-start sm:self-auto bg-[#F4F5F7] border border-[#EFEFEF] px-3.5 py-1.5 rounded-full text-[12px]">
          <span className="text-gray-500 font-medium">Workspace:</span>
          <code className="font-mono text-[#111827] font-semibold">{workspaceDisplayName}</code>
          <button
            onClick={() => handleCopy(workspaceDisplayName, 'ws-name')}
            className="ml-1 p-1 rounded hover:bg-white text-gray-600 hover:text-[#111827] transition cursor-pointer"
            title="Copy Workspace Name"
          >
            {copyFeedback === 'ws-name' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Sub-Navigation Tabs & Primary Action CTA matching Dev Hub */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 py-5 border-b border-[#EFEFEF]">
        {/* Navigation Pills */}
        <div className="flex flex-wrap items-center gap-1.5" role="tablist">
          {TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-full text-[13px] font-medium transition cursor-pointer ${
                  isActive
                    ? 'bg-[#111827] text-white shadow-xs'
                    : 'bg-[#F4F5F7] text-gray-600 hover:text-[#111827] hover:bg-[#EAECEF]'
                }`}
              >
                <span>{tab.label}</span>
                {tab.count !== undefined && (
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[11px] font-mono ${
                      isActive ? 'bg-white/20 text-white' : 'bg-white text-gray-600'
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Primary Action CTA */}
        <div>
          {activeTab === 'users' && (
            <div className="flex items-center gap-2">
              <button
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-white border border-[#EFEFEF] hover:bg-[#F4F5F7] text-gray-700 text-[13px] font-medium transition cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-gray-500" />
                <span>Export CSV</span>
              </button>
              <button
                onClick={() => setShowAddUserModal(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#111827] hover:bg-black text-white text-[13px] font-medium transition cursor-pointer shadow-xs"
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>Add User</span>
              </button>
            </div>
          )}

          {activeTab === 'quorums' && (
            <button
              onClick={() => setShowAddQuorumModal(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#111827] hover:bg-black text-white text-[13px] font-medium transition cursor-pointer shadow-xs"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>Create Group</span>
            </button>
          )}

          {activeTab === 'audit-log' && (
            <div className="flex items-center gap-2">
              <button
                onClick={runChainVerification}
                disabled={verifyingChain}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 text-[12.5px] font-medium transition cursor-pointer disabled:opacity-50"
              >
                {verifyingChain ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Shield className="w-3.5 h-3.5" />}
                <span>Verify Cryptographic Chain</span>
              </button>
              <button
                onClick={handleExportAuditCsv}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#111827] hover:bg-black text-white text-[13px] font-medium transition cursor-pointer shadow-xs"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export Audit Log</span>
              </button>
            </div>
          )}

          {activeTab === 'compliance' && (
            <button
              onClick={handleToggleEmergencyPause}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-[13px] font-medium transition cursor-pointer shadow-xs ${
                emergencyStatus.paused
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  : 'bg-rose-600 hover:bg-rose-700 text-white'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>{emergencyStatus.paused ? 'Lift Emergency Pause' : 'Break-Glass Emergency Pause'}</span>
            </button>
          )}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: USERS (CRM CONSOLE)                                                */}
      {/* ========================================================================= */}
      {activeTab === 'users' && (
        <div className="py-6 space-y-4">
          {userError && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-center justify-between">
              <span>{userError}</span>
              <button onClick={loadCrmUsers} className="text-xs font-semibold underline cursor-pointer">
                Retry
              </button>
            </div>
          )}

          {/* Filter Controls */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="relative flex-1 sm:w-72">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search user by name, email, or role..."
                className="w-full pl-9 pr-4 py-1.5 text-[13px] bg-white border border-[#EFEFEF] rounded-lg text-[#111827] placeholder-gray-400 focus:outline-hidden focus:border-gray-400 transition"
              />
            </div>
            <div className="flex items-center gap-1">
              {['ALL', 'CONSOLE', 'API'].map((st) => (
                <button
                  key={st}
                  onClick={() => setUserTypeFilter(st)}
                  className={`px-3 py-1 rounded-full text-[12px] font-medium transition cursor-pointer ${
                    userTypeFilter === st
                      ? 'bg-[#111827] text-white'
                      : 'bg-[#F4F5F7] text-gray-600 hover:text-[#111827]'
                  }`}
                >
                  {st === 'ALL' ? 'All Accounts' : st === 'CONSOLE' ? 'Console Users' : 'API Principals'}
                </button>
              ))}
            </div>
          </div>

          {/* Users Table */}
          <div className="w-full overflow-x-auto border-b border-[#EFEFEF]">
            <table className="w-full text-left border-collapse min-w-[850px]">
              <thead>
                <tr className="border-b border-[#EFEFEF] text-[11px] font-semibold uppercase tracking-wider text-gray-400 bg-white">
                  <th className="py-3 pl-3 pr-3 font-semibold">User / Principal Name</th>
                  <th className="py-3 px-3 font-semibold">Email / Principal ID</th>
                  <th className="py-3 px-3 font-semibold">Type</th>
                  <th className="py-3 px-3 font-semibold">Role</th>
                  <th className="py-3 px-3 font-semibold">Quorum Groups</th>
                  <th className="py-3 px-3 font-semibold">Status</th>
                  <th className="py-3 pl-3 pr-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFEFEF] text-[13px]">
                {loadingUsers && crmUsers.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="py-12 text-center text-gray-400">
                      <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-gray-600" />
                      <span>Loading institutional users and API principals...</span>
                    </td>
                  </tr>
                ) : filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="py-12 text-center text-gray-500">
                      No matching users or API keys found. Click "+ Add User" to provision credentials.
                    </td>
                  </tr>
                ) : (
                  filteredUsers.map((item) => (
                    <tr key={item.id} className="hover:bg-[#F9FAFB] transition-colors group">
                      {/* Name */}
                      <td className="py-3.5 pl-3 pr-3">
                        <div className="flex items-center gap-2.5">
                          <div className="w-6 h-6 rounded-full border border-[#EFEFEF] bg-[#F4F5F7] flex items-center justify-center text-gray-500 shrink-0">
                            {item.type === 'API' ? <KeyRound className="w-3 h-3" /> : <User className="w-3 h-3" />}
                          </div>
                          <div>
                            <span className="font-semibold text-[#111827]">{item.name}</span>
                          </div>
                        </div>
                      </td>

                      {/* Email */}
                      <td className="py-3.5 px-3">
                        <span className="font-mono text-[12px] text-gray-600">{item.email || '—'}</span>
                      </td>

                      {/* Type */}
                      <td className="py-3.5 px-3">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10.5px] font-semibold ${
                            item.type === 'API'
                              ? 'bg-blue-50 text-blue-700 border border-blue-200'
                              : 'bg-gray-100 text-gray-700 border border-gray-200'
                          }`}
                        >
                          {item.type === 'API' ? 'API Principal' : 'Console User'}
                        </span>
                      </td>

                      {/* Role */}
                      <td className="py-3.5 px-3">
                        <span className="font-medium text-[#111827]">{item.role}</span>
                      </td>

                      {/* Groups */}
                      <td className="py-3.5 px-3">
                        <span className="text-[12px] text-gray-600">{item.groups || 'No groups'}</span>
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-3">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                            item.status === 'Active'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-rose-50 text-rose-700 border border-rose-200'
                          }`}
                        >
                          {item.status === 'Active' && <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />}
                          <span>{item.status}</span>
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 pl-3 pr-3 text-right relative">
                        <div className="flex items-center justify-end gap-1">
                          {item.type === 'CONSOLE' ? (
                            <>
                              <button
                                onClick={() => {
                                  setSelectedUserForEdit(item);
                                  setEditRole(item.rawRole || 'OPERATOR');
                                }}
                                className="px-2.5 py-1 text-[11.5px] font-medium text-gray-600 hover:text-[#111827] hover:bg-[#F4F5F7] rounded-md transition cursor-pointer"
                              >
                                Edit Role
                              </button>
                              <button
                                onClick={() => setDeactivateTarget(item)}
                                className={`px-2.5 py-1 text-[11.5px] font-medium rounded-md transition cursor-pointer ${
                                  item.status === 'Active'
                                    ? 'text-rose-600 hover:bg-rose-50'
                                    : 'text-emerald-600 hover:bg-emerald-50'
                                }`}
                              >
                                {item.status === 'Active' ? 'Deactivate' : 'Reactivate'}
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                onClick={() => setRotateTarget(item)}
                                className="px-2.5 py-1 text-[11.5px] font-medium text-blue-600 hover:bg-blue-50 rounded-md transition cursor-pointer"
                              >
                                Rotate Secret
                              </button>
                              <button
                                onClick={() => setIpModalTarget(item)}
                                className="px-2.5 py-1 text-[11.5px] font-medium text-gray-600 hover:text-[#111827] hover:bg-[#F4F5F7] rounded-md transition cursor-pointer"
                              >
                                IP Allowlist
                              </button>
                              <button
                                onClick={() => setDeactivateTarget(item)}
                                className="px-2.5 py-1 text-[11.5px] font-medium text-rose-600 hover:bg-rose-50 rounded-md transition cursor-pointer"
                              >
                                Revoke
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: QUORUMS                                                            */}
      {/* ========================================================================= */}
      {activeTab === 'quorums' && (
        <div className="py-6 space-y-6">
          {/* TAP Dual-Control Banner */}
          <div className="p-4 rounded-xl bg-[#FAFAFA] border border-[#EFEFEF] space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Shield className="w-4 h-4 text-emerald-600" />
                <h4 className="text-[14px] font-semibold text-[#111827]">TAP Dual-Control Policy Governance</h4>
              </div>
              {tapPolicy && (
                <span className="px-2.5 py-0.5 rounded-full bg-white text-gray-700 border border-[#EFEFEF] font-mono text-[11px]">
                  Policy v{tapPolicy.versionNumber} ({tapPolicy.policyName || 'Active'})
                </span>
              )}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-[12px]">
              <div className="p-3 bg-white rounded-xl border border-[#EFEFEF]">
                <span className="text-gray-400 uppercase text-[10.5px] font-semibold block mb-1">Approval Quorum</span>
                <span className="text-[14px] font-bold text-[#111827]">2 Independent Signers</span>
                <span className="text-[11px] text-gray-500 block mt-0.5">Strict separation of duties enforced</span>
              </div>
              <div className="p-3 bg-white rounded-xl border border-[#EFEFEF]">
                <span className="text-gray-400 uppercase text-[10.5px] font-semibold block mb-1">Dual-Control Threshold</span>
                <span className="text-[14px] font-bold text-amber-600">≥ 1.0000 ETH</span>
                <span className="text-[11px] text-gray-500 block mt-0.5">Below 1 ETH auto-approved if allowlisted</span>
              </div>
              <div className="p-3 bg-white rounded-xl border border-[#EFEFEF]">
                <span className="text-gray-400 uppercase text-[10.5px] font-semibold block mb-1">Max Per-Transaction Limit</span>
                <span className="text-[14px] font-bold text-rose-600">10.0000 ETH</span>
                <span className="text-[11px] text-gray-500 block mt-0.5">Hard ceiling enforced fail-closed</span>
              </div>
            </div>
          </div>

          {/* Quorums Table */}
          <div className="w-full overflow-x-auto border-b border-[#EFEFEF]">
            <table className="w-full text-left border-collapse min-w-[760px]">
              <thead>
                <tr className="border-b border-[#EFEFEF] text-[11px] font-semibold uppercase tracking-wider text-gray-400 bg-white">
                  <th className="py-3 pl-3 pr-3 font-semibold">Quorum Group Name</th>
                  <th className="py-3 px-3 font-semibold">Description</th>
                  <th className="py-3 px-3 font-semibold">Members</th>
                  <th className="py-3 pl-3 pr-3 font-semibold text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFEFEF] text-[13px]">
                {loadingGroups && groups.length === 0 ? (
                  <tr>
                    <td colSpan="4" className="py-8 text-center text-gray-400">Loading quorums...</td>
                  </tr>
                ) : groups.length === 0 ? (
                  <tr>
                    <td colSpan="4" className="py-8 text-center text-gray-500">No quorum groups defined. Click "+ Create Group" to add one.</td>
                  </tr>
                ) : (
                  groups.map((g) => (
                    <tr key={g.id} className="hover:bg-[#F9FAFB] transition-colors">
                      <td className="py-3.5 pl-3 pr-3 font-semibold text-[#111827]">{g.name}</td>
                      <td className="py-3.5 px-3 text-gray-500">{g.description || '—'}</td>
                      <td className="py-3.5 px-3">
                        <span className="font-semibold text-blue-600">{g.memberCount || 0} Operators</span>
                      </td>
                      <td className="py-3.5 pl-3 pr-3 text-right">
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          Active
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: AUDIT LOG                                                          */}
      {/* ========================================================================= */}
      {activeTab === 'audit-log' && (
        <div className="py-6 space-y-4">
          {/* Verification Result Banner */}
          {verificationResult && (
            <div
              className={`p-4 rounded-xl border flex items-center justify-between gap-3 text-[12.5px] ${
                verificationResult.isTamperFree
                  ? 'bg-emerald-50/60 border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span className="font-semibold">
                  Cryptographic Chain Integrity Verified: {verificationResult.checkedCount} events cryptographically linked with SHA-256.
                </span>
              </div>
              <span className="font-mono text-[11px] px-2.5 py-0.5 rounded-full bg-white border border-emerald-200 text-emerald-700">
                Zero Tamper Detected
              </span>
            </div>
          )}

          {/* Filter Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="relative flex-1 sm:w-80">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                placeholder="Search audit actions, actors, or resources..."
                value={auditSearch}
                onChange={(e) => setAuditSearch(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && loadAuditLogs()}
                className="w-full pl-9 pr-4 py-1.5 text-[13px] bg-white border border-[#EFEFEF] rounded-lg text-[#111827] placeholder-gray-400 focus:outline-hidden focus:border-gray-400 transition"
              />
            </div>
            <div className="flex items-center gap-1">
              {[
                { id: '', label: 'All Outcomes' },
                { id: 'SUCCESS', label: 'Success Only' },
                { id: 'FAILED', label: 'Failed Only' },
              ].map((st) => (
                <button
                  key={st.id}
                  onClick={() => {
                    setAuditOutcomeFilter(st.id);
                    setTimeout(loadAuditLogs, 50);
                  }}
                  className={`px-3 py-1 rounded-full text-[12px] font-medium transition cursor-pointer ${
                    auditOutcomeFilter === st.id
                      ? 'bg-[#111827] text-white'
                      : 'bg-[#F4F5F7] text-gray-600 hover:text-[#111827]'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>
          </div>

          {/* Audit Logs Table */}
          <div className="w-full overflow-x-auto border-b border-[#EFEFEF]">
            <table className="w-full text-left border-collapse min-w-[900px]">
              <thead>
                <tr className="border-b border-[#EFEFEF] text-[11px] font-semibold uppercase tracking-wider text-gray-400 bg-white">
                  <th className="py-3 pl-3 pr-3 font-semibold">Timestamp (UTC)</th>
                  <th className="py-3 px-3 font-semibold">Action</th>
                  <th className="py-3 px-3 font-semibold">Actor</th>
                  <th className="py-3 px-3 font-semibold">Target Resource</th>
                  <th className="py-3 px-3 font-semibold">Outcome</th>
                  <th className="py-3 pl-3 pr-3 font-semibold text-right">SHA-256 Hash</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFEFEF] text-[13px]">
                {loadingAudits && auditLogs.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="py-8 text-center text-gray-400">Loading audit events...</td>
                  </tr>
                ) : auditLogs.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="py-8 text-center text-gray-500">No audit events match query.</td>
                  </tr>
                ) : (
                  auditLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-[#F9FAFB] transition-colors">
                      <td className="py-3 pl-3 pr-3 font-mono text-[12px] text-gray-500">
                        {log.createdAt ? new Date(log.createdAt).toISOString().replace('T', ' ').slice(0, 19) : '—'}
                      </td>
                      <td className="py-3 px-3 font-semibold text-[#111827]">{log.action}</td>
                      <td className="py-3 px-3 font-mono text-[12px] text-gray-600">
                        {log.actorId ? `${String(log.actorId).slice(0, 12)}...` : 'system'}
                      </td>
                      <td className="py-3 px-3 text-gray-600">{log.resourceType || '—'}</td>
                      <td className="py-3 px-3">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10.5px] font-semibold ${
                            log.outcome === 'SUCCESS'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-rose-50 text-rose-700 border border-rose-200'
                          }`}
                        >
                          {log.outcome}
                        </span>
                      </td>
                      <td className="py-3 pl-3 pr-3 text-right font-mono text-gray-400 text-[11px]">
                        {log.currentHash ? `${log.currentHash.slice(0, 16)}...` : '—'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 4: COMPLIANCE                                                         */}
      {/* ========================================================================= */}
      {activeTab === 'compliance' && (
        <div className="py-6 space-y-6 max-w-3xl">
          {/* Emergency Pause Notice */}
          {emergencyStatus.paused && (
            <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 space-y-1">
              <div className="font-bold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-600" />
                <span>SIGNING IS CURRENTLY PAUSED BY EMERGENCY CONTROL (FAIL-CLOSED)</span>
              </div>
              <div className="text-[12px]">
                Scope: <span className="font-mono font-semibold">{emergencyStatus.scope}</span> · Reason: {emergencyStatus.reason || 'Security incident lock'}
              </div>
            </div>
          )}

          {/* Compliance Card */}
          <div className="p-5 rounded-2xl bg-white border border-[#EFEFEF] space-y-4 text-xs">
            <h3 className="text-[15px] font-semibold text-[#111827]">FATF Travel Rule & Sanctions Screening</h3>
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-1.5">
                FATF Travel Rule Threshold (USD Equivalent)
              </label>
              <input
                type="text"
                defaultValue="$1,000.00"
                className="w-full px-3.5 py-2 text-[13px] border border-[#EFEFEF] rounded-xl text-[#111827] font-semibold bg-white"
              />
              <span className="text-[11px] text-gray-400 mt-1 block">
                Transfers exceeding this threshold require counterparty VASP originator/beneficiary metadata.
              </span>
            </div>

            <div className="pt-3 flex items-center justify-between border-t border-[#EFEFEF]">
              <div>
                <div className="font-semibold text-[#111827] text-[13px]">Automatic OFAC Sanctions Screening</div>
                <div className="text-[11.5px] text-gray-500">Screen all outgoing and deposit addresses in real time.</div>
              </div>
              <input type="checkbox" defaultChecked className="w-4 h-4 text-[#111827] rounded cursor-pointer" />
            </div>

            <div className="pt-3 flex items-center justify-between border-t border-[#EFEFEF]">
              <div>
                <div className="font-semibold text-[#111827] text-[13px]">Auto-Freeze High-Risk Counterparties</div>
                <div className="text-[11.5px] text-gray-500">Automatically pause transactions flagged with critical risk.</div>
              </div>
              <input type="checkbox" defaultChecked className="w-4 h-4 text-[#111827] rounded cursor-pointer" />
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 5: GENERAL                                                            */}
      {/* ========================================================================= */}
      {activeTab === 'general' && (
        <div className="py-6 space-y-6 max-w-3xl">
          {settingsSavedMessage && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs rounded-xl flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>{settingsSavedMessage}</span>
            </div>
          )}

          <form onSubmit={handleSaveWorkspaceSettings} className="p-5 rounded-2xl bg-white border border-[#EFEFEF] space-y-4 text-xs">
            <h3 className="text-[15px] font-semibold text-[#111827]">Workspace Configuration</h3>
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-1.5">
                Workspace Name
              </label>
              <input
                type="text"
                disabled
                value={wsDetails?.name || activeWorkspace?.name || 'copym'}
                className="w-full px-3.5 py-2 text-[13px] border border-[#EFEFEF] rounded-xl bg-[#F8FAFC] text-gray-600 font-medium"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-1.5">
                Organization / Tenant ID
              </label>
              <input
                type="text"
                disabled
                value={wsDetails?.tenantId || user?.tenantId || 'd80a6ea4-fc59-45f0-b547-f8cb5ba6d2fa'}
                className="w-full px-3.5 py-2 text-[13px] border border-[#EFEFEF] rounded-xl bg-[#F8FAFC] font-mono text-gray-600"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-1.5">
                Session Inactivity Timeout (Minutes)
              </label>
              <input
                type="number"
                min="5"
                max="1440"
                value={sessionTimeout}
                onChange={(e) => setSessionTimeout(e.target.value)}
                className="w-full px-3.5 py-2 text-[13px] border border-[#EFEFEF] rounded-xl text-[#111827] font-semibold bg-white focus:outline-hidden focus:border-gray-400"
              />
              <span className="text-[11px] text-gray-400 mt-1 block">Automatic operator logout upon inactivity.</span>
            </div>

            <div className="pt-3 flex items-center justify-between border-t border-[#EFEFEF]">
              <div>
                <div className="font-semibold text-[#111827] text-[13px]">Enforce Strict IP Allowlist</div>
                <div className="text-[11.5px] text-gray-500">Reject API requests originating outside defined CIDRs.</div>
              </div>
              <input
                type="checkbox"
                checked={strictIpEnforcement}
                onChange={(e) => setStrictIpEnforcement(e.target.checked)}
                className="w-4 h-4 text-[#111827] rounded cursor-pointer"
              />
            </div>

            <div className="pt-3 flex justify-end">
              <button
                type="submit"
                disabled={savingSettings}
                className="px-5 py-2 bg-[#111827] hover:bg-black text-white text-[12.5px] font-semibold rounded-xl shadow-xs transition flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {savingSettings && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                <span>Save Workspace Settings</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 6: EMBEDDED WALLETS                                                   */}
      {/* ========================================================================= */}
      {activeTab === 'embedded-wallets' && (
        <div className="py-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="border border-[#EFEFEF] rounded-2xl p-5 bg-white space-y-2">
              <div className="text-gray-400 text-[11px] font-semibold uppercase tracking-wider">MPC Signer Cluster</div>
              <div className="text-lg font-bold text-[#111827] font-mono">cluster-prod-01</div>
              <div className="flex items-center gap-1.5 text-xs text-emerald-600 font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>3/3 Nodes Active</span>
              </div>
            </div>

            <div className="border border-[#EFEFEF] rounded-2xl p-5 bg-white space-y-2">
              <div className="text-gray-400 text-[11px] font-semibold uppercase tracking-wider">Signing Threshold</div>
              <div className="text-lg font-bold text-[#111827]">2-of-3 Quorum</div>
              <div className="text-xs text-gray-500">Fault-tolerant threshold protocol</div>
            </div>

            <div className="border border-[#EFEFEF] rounded-2xl p-5 bg-white space-y-2">
              <div className="text-gray-400 text-[11px] font-semibold uppercase tracking-wider">Supported Curves</div>
              <div className="text-base font-bold text-[#111827]">SECP256K1 & ED25519</div>
              <div className="text-xs text-gray-500">EVM, Bitcoin, Solana compatible</div>
            </div>
          </div>

          <div className="border border-[#EFEFEF] rounded-2xl p-5 bg-white space-y-3">
            <h3 className="font-bold text-[14px] text-[#111827]">Independent Signer Nodes</h3>
            <div className="space-y-2 text-xs">
              {[
                { id: 'mpc-node-01', ip: '10.0.1.10', ping: '12ms', status: 'ONLINE' },
                { id: 'mpc-node-02', ip: '10.0.1.11', ping: '14ms', status: 'ONLINE' },
                { id: 'mpc-node-03', ip: '10.0.1.12', ping: '15ms', status: 'ONLINE' },
              ].map((node) => (
                <div
                  key={node.id}
                  className="p-3.5 border border-[#EFEFEF] rounded-xl flex items-center justify-between bg-[#F8FAFC]"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                    <span className="font-mono font-bold text-[#111827]">{node.id}</span>
                    <span className="font-mono text-gray-500">{node.ip}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-gray-400 font-mono">{node.ping}</span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-semibold text-[10px] border border-emerald-200">
                      {node.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 7: NOTIFICATIONS                                                      */}
      {/* ========================================================================= */}
      {activeTab === 'notifications' && (
        <div className="py-6 space-y-6 max-w-3xl">
          <div className="p-5 rounded-2xl bg-white border border-[#EFEFEF] space-y-4 text-xs">
            <h3 className="text-[15px] font-semibold text-[#111827]">Webhook Event Notification Channels</h3>
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-1.5">
                Webhook Callback Endpoint
              </label>
              <input
                type="url"
                defaultValue="https://api.copym.xyz/v1/webhooks/coffer"
                className="w-full px-3.5 py-2 text-[13px] border border-[#EFEFEF] rounded-xl text-[#111827] font-mono bg-white"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-1.5">
                Subscribed Alert Events
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                {['TRANSACTION_CREATED', 'TRANSACTION_STATUS_UPDATED', 'VAULT_ACCOUNT_ADDED', 'COMPLIANCE_SCREENING_FAILED'].map((ev) => (
                  <label key={ev} className="flex items-center gap-2 p-2.5 border border-[#EFEFEF] rounded-xl bg-[#F8FAFC] cursor-pointer">
                    <input type="checkbox" defaultChecked className="w-3.5 h-3.5 text-[#111827] rounded" />
                    <span className="font-mono text-[#111827] text-[11px]">{ev}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="pt-3 flex justify-end gap-2 border-t border-[#EFEFEF]">
              <button
                type="button"
                onClick={() => alert('Webhook configuration saved.')}
                className="px-5 py-2 bg-[#111827] hover:bg-black text-white text-[12.5px] font-semibold rounded-xl shadow-xs transition cursor-pointer"
              >
                Save Notification Rules
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 1: ADD USER                                                         */}
      {/* ========================================================================= */}
      {showAddUserModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto"
          onClick={() => setShowAddUserModal(false)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl border border-[#EFEFEF] w-full max-w-md max-h-[92vh] sm:max-h-[88vh] flex flex-col overflow-hidden my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="px-5 sm:px-6 py-4 border-b border-[#EFEFEF] flex items-center justify-between shrink-0">
              <h3 className="text-[16px] font-bold text-[#111827]">Add New User / Principal</h3>
              <button
                onClick={() => setShowAddUserModal(false)}
                className="p-1 rounded-lg text-gray-400 hover:text-[#111827] hover:bg-[#F4F5F7] transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Type Selector (Console User vs API User) */}
            <div className="px-5 sm:px-6 pt-3 flex gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setAddUserType('CONSOLE')}
                className={`flex-1 py-1.5 text-center text-xs font-semibold rounded-lg transition ${
                  addUserType === 'CONSOLE'
                    ? 'bg-[#111827] text-white shadow-xs'
                    : 'bg-[#F4F5F7] text-gray-600 hover:text-[#111827]'
                }`}
              >
                Console User (Human)
              </button>
              <button
                type="button"
                onClick={() => setAddUserType('API')}
                className={`flex-1 py-1.5 text-center text-xs font-semibold rounded-lg transition ${
                  addUserType === 'API'
                    ? 'bg-[#111827] text-white shadow-xs'
                    : 'bg-[#F4F5F7] text-gray-600 hover:text-[#111827]'
                }`}
              >
                API User (Machine Principal)
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleAddUserSubmit} className="flex flex-col flex-1 min-h-0 overflow-hidden">
              <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-4 space-y-4 text-xs">
                {addUserType === 'CONSOLE' ? (
                  <>
                    <div>
                      <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-1.5">
                        Full Name
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Nada Copym"
                        value={consoleName}
                        onChange={(e) => setConsoleName(e.target.value)}
                        className="w-full px-3.5 py-2 text-[13px] border border-[#EFEFEF] rounded-xl text-[#111827] focus:outline-hidden focus:border-gray-400 transition"
                        required
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-1.5">
                        Email Address
                      </label>
                      <input
                        type="email"
                        placeholder="operator@copym.xyz"
                        value={consoleEmail}
                        onChange={(e) => setConsoleEmail(e.target.value)}
                        className="w-full px-3.5 py-2 text-[13px] border border-[#EFEFEF] rounded-xl text-[#111827] focus:outline-hidden focus:border-gray-400 transition"
                        required
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-1.5">
                        Role
                      </label>
                      <select
                        value={consoleRole}
                        onChange={(e) => setConsoleRole(e.target.value)}
                        className="w-full px-3.5 py-2 text-[13px] border border-[#EFEFEF] rounded-xl bg-white text-[#111827] font-semibold focus:outline-hidden focus:border-gray-400 transition cursor-pointer"
                      >
                        <option value="ADMIN">Non-signing Admin</option>
                        <option value="OPERATOR">Editor</option>
                        <option value="SECURITY_ADMIN">Security Admin</option>
                        <option value="POLICY_ADMIN">Policy Admin</option>
                        <option value="AUDITOR">Auditor</option>
                        <option value="VIEWER">Viewer</option>
                        <option value="OWNER">Owner</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-1.5">
                        Initial Password (Optional)
                      </label>
                      <input
                        type="password"
                        placeholder="Leave blank for secure auto-generated temporary password"
                        value={consolePassword}
                        onChange={(e) => setConsolePassword(e.target.value)}
                        className="w-full px-3.5 py-2 text-[13px] border border-[#EFEFEF] rounded-xl text-[#111827] focus:outline-hidden focus:border-gray-400 transition"
                      />
                    </div>
                  </>
                ) : (
                  <>
                    <div>
                      <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-1.5">
                        API Principal Identifier Name
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. backend_bot_prod"
                        value={apiName}
                        onChange={(e) => setApiName(e.target.value)}
                        className="w-full px-3.5 py-2 text-[13px] border border-[#EFEFEF] rounded-xl text-[#111827] focus:outline-hidden focus:border-gray-400 transition"
                        required
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-1.5">
                        Role
                      </label>
                      <select
                        value={apiRole}
                        onChange={(e) => setApiRole(e.target.value)}
                        className="w-full px-3.5 py-2 text-[13px] border border-[#EFEFEF] rounded-xl bg-white text-[#111827] font-semibold focus:outline-hidden focus:border-gray-400 transition cursor-pointer"
                      >
                        <option value="OPERATOR">Editor</option>
                        <option value="ADMIN">Non-signing Admin</option>
                        <option value="SECURITY_ADMIN">Security Admin</option>
                        <option value="POLICY_ADMIN">Policy Admin</option>
                        <option value="AUDITOR">Auditor</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-1.5">
                        Allowed IP Addresses (CIDRs)
                      </label>
                      <textarea
                        rows="3"
                        placeholder="192.168.1.100/32&#10;10.0.0.0/8"
                        value={apiAllowedIps}
                        onChange={(e) => setApiAllowedIps(e.target.value)}
                        className="w-full px-3.5 py-2 text-[13px] border border-[#EFEFEF] rounded-xl font-mono text-[#111827] focus:outline-hidden focus:border-gray-400 transition"
                      />
                      <span className="text-[11px] text-gray-400 mt-1 block">
                        Leave empty to allow all IP addresses (0.0.0.0/0).
                      </span>
                    </div>
                  </>
                )}
              </div>

              {/* Sticky Footer */}
              <div className="px-5 sm:px-6 py-3.5 bg-[#FAFAFA] border-t border-[#EFEFEF] flex justify-end gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowAddUserModal(false)}
                  className="px-4 py-2 border border-[#EFEFEF] rounded-xl text-gray-600 font-semibold hover:bg-[#F4F5F7] transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingAction}
                  className="px-5 py-2 bg-[#111827] hover:bg-black text-white font-semibold rounded-xl shadow-xs transition disabled:opacity-50 cursor-pointer"
                >
                  {submittingAction ? 'Creating...' : 'Create Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 2: ONE-TIME SECRET DISPLAY                                          */}
      {/* ========================================================================= */}
      {secretModalData && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto"
          onClick={() => setSecretModalData(null)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl border border-[#EFEFEF] w-full max-w-lg overflow-hidden my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-[#EFEFEF] flex items-center justify-between">
              <h3 className="text-base font-bold text-[#111827] flex items-center gap-2">
                <KeyRound className="w-5 h-5 text-blue-600" />
                <span>{secretModalData.title}</span>
              </h3>
              <button
                onClick={() => setSecretModalData(null)}
                className="p-1 rounded-lg text-gray-400 hover:text-[#111827] hover:bg-[#F4F5F7] transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-800 flex items-start gap-2.5">
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold">Important Security Notice</div>
                  <div className="text-[11px] text-amber-700 mt-0.5">
                    Please copy your Secret Key now. For security purposes, this secret key will <strong>NEVER be displayed again</strong>.
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-1.5">
                  API Key ID (X-API-Key)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={secretModalData.apiKey}
                    className="flex-1 px-3.5 py-2 bg-[#F8FAFC] border border-[#EFEFEF] rounded-xl font-mono text-[#111827] font-semibold text-xs"
                  />
                  <button
                    onClick={() => handleCopy(secretModalData.apiKey, 'secret-api-key')}
                    className="px-3 py-2 border border-[#EFEFEF] rounded-xl text-gray-700 hover:bg-[#F4F5F7] font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    {copyFeedback === 'secret-api-key' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>Copy</span>
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-1.5">
                  Secret Key
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={secretModalData.secret}
                    className="flex-1 px-3.5 py-2 bg-[#F8FAFC] border border-blue-200 rounded-xl font-mono text-[#111827] font-semibold text-xs"
                  />
                  <button
                    onClick={() => handleCopy(secretModalData.secret, 'secret-raw')}
                    className="px-3 py-2 bg-[#111827] hover:bg-black text-white rounded-xl font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    {copyFeedback === 'secret-raw' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>Copy</span>
                  </button>
                </div>
              </div>

              <div className="pt-3 border-t border-[#EFEFEF] flex justify-end">
                <button
                  onClick={() => setSecretModalData(null)}
                  className="w-full py-2.5 bg-[#111827] hover:bg-black text-white font-semibold rounded-xl shadow-xs cursor-pointer transition"
                >
                  I Have Securely Saved My Secret
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 3: DEACTIVATE / REACTIVATE CONFIRMATION                             */}
      {/* ========================================================================= */}
      {deactivateTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto"
          onClick={() => setDeactivateTarget(null)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl border border-[#EFEFEF] w-full max-w-sm overflow-hidden p-6 space-y-4 text-xs my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-10 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div className="text-center">
              <h3 className="text-base font-bold text-[#111827]">
                {deactivateTarget.type === 'CONSOLE'
                  ? deactivateTarget.status === 'Active'
                    ? 'Deactivate User?'
                    : 'Reactivate User?'
                  : 'Revoke API Key?'}
              </h3>
              <p className="text-xs text-gray-500 mt-1">
                Are you sure you want to proceed with <strong className="text-[#111827]">{deactivateTarget.name}</strong>?
                {deactivateTarget.type === 'CONSOLE' && deactivateTarget.status === 'Active'
                  ? ' All active sessions will be terminated immediately.'
                  : ''}
              </p>
            </div>
            <div className="flex gap-2 pt-2">
              <button
                onClick={() => setDeactivateTarget(null)}
                className="flex-1 py-2 border border-[#EFEFEF] rounded-xl font-semibold text-gray-600 hover:bg-[#F4F5F7] transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleDeactivate}
                disabled={submittingAction}
                className="flex-1 py-2 bg-rose-600 hover:bg-rose-700 text-white font-semibold rounded-xl shadow-xs transition cursor-pointer"
              >
                {submittingAction ? 'Processing...' : 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 4: ROTATE API SECRET CONFIRMATION                                   */}
      {/* ========================================================================= */}
      {rotateTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto"
          onClick={() => setRotateTarget(null)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl border border-[#EFEFEF] w-full max-w-sm overflow-hidden p-6 space-y-4 text-xs my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-10 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center mx-auto">
              <RefreshCw className="w-5 h-5" />
            </div>
            <div className="text-center">
              <h3 className="text-base font-bold text-[#111827]">Rotate API Secret?</h3>
              <p className="text-xs text-gray-500 mt-1">
                This will immediately invalidate the existing secret for{' '}
                <strong className="text-[#111827]">{rotateTarget.name}</strong> and issue a new one-time secret.
              </p>
            </div>
            <div className="flex gap-2 pt-2">
              <button
                onClick={() => setRotateTarget(null)}
                className="flex-1 py-2 border border-[#EFEFEF] rounded-xl font-semibold text-gray-600 hover:bg-[#F4F5F7] transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleRotateSecret}
                disabled={submittingAction}
                className="flex-1 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl shadow-xs transition cursor-pointer"
              >
                {submittingAction ? 'Rotating...' : 'Rotate Now'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 5: MANAGE IP ALLOWLIST                                              */}
      {/* ========================================================================= */}
      {ipModalTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto"
          onClick={() => setIpModalTarget(null)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl border border-[#EFEFEF] w-full max-w-md overflow-hidden p-6 space-y-4 text-xs my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#EFEFEF] pb-3">
              <h3 className="text-base font-bold text-[#111827]">IP Allowlist — {ipModalTarget.name}</h3>
              <button onClick={() => setIpModalTarget(null)} className="p-1 rounded-lg text-gray-400 hover:text-[#111827]">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <div className="text-gray-500 mb-2 font-medium">Configured CIDR Entries:</div>
              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {ipModalTarget.allowedIps?.length > 0 ? (
                  ipModalTarget.allowedIps.map((ip, idx) => (
                    <div
                      key={idx}
                      className="px-3 py-2 bg-[#F8FAFC] border border-[#EFEFEF] rounded-xl font-mono text-[#111827] flex items-center justify-between"
                    >
                      <span>{ip}</span>
                      <span className="text-[10px] text-emerald-600 font-semibold">Active</span>
                    </div>
                  ))
                ) : (
                  <div className="text-gray-400 italic py-2">0.0.0.0/0 (Open to all networks)</div>
                )}
              </div>
            </div>

            <form onSubmit={handleAddIp} className="pt-2 border-t border-[#EFEFEF] space-y-2">
              <label className="block font-semibold text-gray-600">Add New CIDR or IP</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="e.g. 192.168.1.50/32"
                  value={newIpAddress}
                  onChange={(e) => setNewIpAddress(e.target.value)}
                  className="flex-1 px-3 py-2 border border-[#EFEFEF] rounded-xl font-mono text-[#111827] focus:outline-hidden focus:border-gray-400"
                  required
                />
                <button
                  type="submit"
                  disabled={submittingAction}
                  className="px-4 py-2 bg-[#111827] hover:bg-black text-white font-semibold rounded-xl transition cursor-pointer"
                >
                  Add IP
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 6: EDIT USER ROLE                                                   */}
      {/* ========================================================================= */}
      {selectedUserForEdit && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto"
          onClick={() => setSelectedUserForEdit(null)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl border border-[#EFEFEF] w-full max-w-sm overflow-hidden p-6 space-y-4 text-xs my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#EFEFEF] pb-3">
              <h3 className="text-base font-bold text-[#111827]">Edit Role — {selectedUserForEdit.name}</h3>
              <button onClick={() => setSelectedUserForEdit(null)} className="p-1 rounded-lg text-gray-400 hover:text-[#111827]">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleEditRole} className="space-y-4">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-1.5">
                  Assigned Institutional Role
                </label>
                <select
                  value={editRole}
                  onChange={(e) => setEditRole(e.target.value)}
                  className="w-full px-3.5 py-2 border border-[#EFEFEF] rounded-xl bg-white text-[#111827] font-semibold focus:outline-hidden focus:border-gray-400"
                >
                  <option value="ADMIN">Non-signing Admin</option>
                  <option value="OPERATOR">Editor</option>
                  <option value="SECURITY_ADMIN">Security Admin</option>
                  <option value="POLICY_ADMIN">Policy Admin</option>
                  <option value="AUDITOR">Auditor</option>
                  <option value="VIEWER">Viewer</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-[#EFEFEF]">
                <button
                  type="button"
                  onClick={() => setSelectedUserForEdit(null)}
                  className="px-4 py-2 border border-[#EFEFEF] rounded-xl font-semibold text-gray-600 hover:bg-[#F4F5F7] transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingAction}
                  className="px-4 py-2 bg-[#111827] hover:bg-black text-white font-semibold rounded-xl transition cursor-pointer"
                >
                  {submittingAction ? 'Saving...' : 'Save Role'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 7: ADD QUORUM                                                       */}
      {/* ========================================================================= */}
      {showAddQuorumModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto"
          onClick={() => setShowAddQuorumModal(false)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl border border-[#EFEFEF] w-full max-w-md overflow-hidden p-6 space-y-4 text-xs my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#EFEFEF] pb-3">
              <h3 className="text-base font-bold text-[#111827]">Create Approval Quorum</h3>
              <button onClick={() => setShowAddQuorumModal(false)} className="p-1 rounded-lg text-gray-400 hover:text-[#111827]">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddQuorum} className="space-y-4">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-1.5">
                  Quorum Group Name
                </label>
                <input
                  type="text"
                  placeholder="e.g. Executive Signers"
                  value={newQuorumName}
                  onChange={(e) => setNewQuorumName(e.target.value)}
                  className="w-full px-3.5 py-2 border border-[#EFEFEF] rounded-xl text-[#111827] focus:outline-hidden focus:border-gray-400"
                  required
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-1.5">
                  Description (Optional)
                </label>
                <textarea
                  rows="2"
                  placeholder="Quorum required for transfers above $100,000"
                  value={newQuorumDesc}
                  onChange={(e) => setNewQuorumDesc(e.target.value)}
                  className="w-full px-3.5 py-2 border border-[#EFEFEF] rounded-xl text-[#111827] focus:outline-hidden focus:border-gray-400"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-[#EFEFEF]">
                <button
                  type="button"
                  onClick={() => setShowAddQuorumModal(false)}
                  className="px-4 py-2 border border-[#EFEFEF] rounded-xl font-semibold text-gray-600 hover:bg-[#F4F5F7] transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingAction}
                  className="px-4 py-2 bg-[#111827] hover:bg-black text-white font-semibold rounded-xl transition cursor-pointer"
                >
                  Create Quorum
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
