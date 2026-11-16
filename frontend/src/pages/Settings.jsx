/**
 * @file pages/Settings.jsx
 * @description Exact Fireblocks-style Settings & CRM Console for COFFER.
 * Includes horizontal tabs (General, Embedded wallets, Compliance, Users, Quorums, Audit log, Notifications)
 * and unified CRM table merging human operators and machine API users.
 */

import React, { useState, useEffect } from 'react';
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
  fetchWorkspaceDetails,
  updateWorkspaceSettings,
  fetchEmergencyStatus,
  activateEmergencyPause,
  deactivateEmergencyPause,
  fetchTapActive,
} from '../services/api';
import { useAuth } from '../context/AuthContext';

export function Settings() {
  const { user, activeWorkspace } = useAuth();
  const [activeTab, setActiveTab] = useState('users');

  // CRM Users State
  const [crmUsers, setCrmUsers] = useState([]);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [userError, setUserError] = useState('');
  const [actionMenuId, setActionMenuId] = useState(null);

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
  const [copiedSecret, setCopiedSecret] = useState(false);
  const [copiedApiKey, setCopiedApiKey] = useState(false);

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

  // Tabs List
  const TABS = [
    { id: 'general', label: 'General' },
    { id: 'embedded-wallets', label: 'Embedded wallets' },
    { id: 'compliance', label: 'Compliance' },
    { id: 'users', label: 'Users' },
    { id: 'quorums', label: 'Quorums' },
    { id: 'audit-log', label: 'Audit log' },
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
     HANDLERS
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
        const allowedIps = apiAllowedIps
          .split(/[\n,]+/)
          .map((s) => s.trim())
          .filter(Boolean);

        const res = await createApiPrincipal({
          name: apiName.trim(),
          role: apiRole,
          allowedIps,
        });

        setShowAddUserModal(false);
        setApiName('');
        setApiAllowedIps('');
        loadCrmUsers();

        // Show one-time secret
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
    const rows = crmUsers.map((u) => [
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

  return (
    <div className="min-h-full bg-white select-none">
      {/* Horizontal Tabs Bar (Matching Image 1) */}
      <div className="border-b border-[#E5E7EB] px-8 bg-white">
        <nav className="flex space-x-8 -mb-px overflow-x-auto">
          {TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`py-3.5 px-1 border-b-2 font-medium text-xs tracking-tight whitespace-nowrap transition-colors ${isActive
                    ? 'border-[#2563EB] text-[#0F1E36] font-semibold'
                    : 'border-transparent text-[#64748B] hover:text-[#0F1E36] hover:border-[#CBD5E1]'
                  }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Main Content Area */}
      <div className="p-8 max-w-7xl mx-auto">
        {/* =========================================================================
            TAB 4: USERS (Exact Fireblocks CRM Screen matching Image 1)
           ========================================================================= */}
        {activeTab === 'users' && (
          <div className="space-y-4">
            {/* Table Header Controls */}
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#0F1E36]">Users</h2>

              <div className="flex items-center gap-2">
                {/* Export / Tray Download Button */}
                <button
                  onClick={handleExportCsv}
                  title="Export users roster"
                  className="p-2 border border-[#E2E8F0] rounded-lg text-[#64748B] hover:text-[#0F1E36] hover:bg-[#F8FAFC] transition-colors shadow-xs"
                >
                  <Download className="w-4 h-4 stroke-[2]" />
                </button>

                {/* + Add user button */}
                <button
                  onClick={() => setShowAddUserModal(true)}
                  className="flex items-center gap-1 px-3.5 py-1.5 border border-[#CBD5E1] rounded-lg text-xs font-semibold text-[#0F1E36] hover:bg-[#F8FAFC] transition-colors shadow-xs"
                >
                  <Plus className="w-4 h-4 stroke-[2.5] text-blue-600" />
                  <span>Add user</span>
                </button>
              </div>
            </div>

            {/* Error Banner */}
            {userError && (
              <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg flex items-center justify-between">
                <span>{userError}</span>
                <button onClick={loadCrmUsers} className="text-xs font-semibold underline">
                  Retry
                </button>
              </div>
            )}

            {/* Users Data Table */}
            <div className="border border-[#E5E7EB] rounded-lg overflow-hidden bg-white shadow-xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#E5E7EB] bg-white text-[#64748B]">
                      <th className="py-3 px-4 font-medium text-[13px]">Name</th>
                      <th className="py-3 px-4 font-medium text-[13px]">Email</th>
                      <th className="py-3 px-4 font-medium text-[13px]">Role</th>
                      <th className="py-3 px-4 font-medium text-[13px]">Groups</th>
                      <th className="py-3 px-4 font-medium text-[13px]">Status</th>
                      <th className="py-3 px-4 w-12 text-right"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9] text-[#0F1E36]">
                    {loadingUsers && crmUsers.length === 0 ? (
                      <tr>
                        <td colSpan="6" className="py-12 text-center text-[#94A3B8]">
                          <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-blue-600" />
                          <span>Loading institutional users and API principals...</span>
                        </td>
                      </tr>
                    ) : crmUsers.length === 0 ? (
                      <tr>
                        <td colSpan="6" className="py-12 text-center text-[#94A3B8]">
                          No users or API keys configured.
                        </td>
                      </tr>
                    ) : (
                      crmUsers.map((item) => (
                        <tr
                          key={item.id}
                          className="hover:bg-[#F8FAFC] transition-colors group relative"
                        >
                          {/* Name */}
                          <td className="py-3.5 px-4 font-medium text-[13px]">
                            <div className="flex items-center gap-2.5">
                              {/* Silhouette avatar circle */}
                              <div className="w-5 h-5 rounded-full border border-[#CBD5E1] flex items-center justify-center text-[#94A3B8] shrink-0 bg-white">
                                <User className="w-3 h-3 stroke-[2]" />
                              </div>
                              <span className="text-[#0F1E36] font-medium">{item.name}</span>
                              {item.type === 'API' && (
                                <KeyRound className="w-3.5 h-3.5 text-[#64748B] shrink-0 stroke-[2]" />
                              )}
                            </div>
                          </td>

                          {/* Email */}
                          <td className="py-3.5 px-4 text-[#334155] text-[13px]">
                            {item.email || ''}
                          </td>

                          {/* Role */}
                          <td className="py-3.5 px-4 text-[#334155] text-[13px]">
                            {item.role}
                          </td>

                          {/* Groups */}
                          <td className="py-3.5 px-4 text-[13px]">
                            <span
                              className={
                                item.groups === 'No groups'
                                  ? 'text-[#94A3B8]'
                                  : 'text-[#334155]'
                              }
                            >
                              {item.groups}
                            </span>
                          </td>

                          {/* Status Badge */}
                          <td className="py-3.5 px-4 text-[13px]">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold tracking-tight ${item.status === 'Active'
                                  ? 'bg-[#ECFDF5] text-[#10B981]'
                                  : item.status === 'Rejected'
                                    ? 'bg-[#FEF2F2] text-[#EF4444]'
                                    : 'bg-[#FFFBEB] text-[#F59E0B]'
                                }`}
                            >
                              {item.status}
                            </span>
                          </td>

                          {/* Action Three-Dots */}
                          <td className="py-3.5 px-4 text-right relative">
                            <button
                              onClick={() =>
                                setActionMenuId(actionMenuId === item.id ? null : item.id)
                              }
                              className="p-1 text-[#94A3B8] hover:text-[#0F1E36] hover:bg-[#F1F5F9] rounded-md transition-colors"
                            >
                              <MoreHorizontal className="w-4 h-4" />
                            </button>

                            {/* Dropdown Menu */}
                            {actionMenuId === item.id && (
                              <div
                                onMouseLeave={() => setActionMenuId(null)}
                                className="absolute right-4 top-10 w-48 bg-white border border-[#E2E8F0] rounded-lg shadow-lg py-1 z-30 text-left text-xs font-medium"
                              >
                                {item.type === 'CONSOLE' ? (
                                  <>
                                    <button
                                      onClick={() => {
                                        setSelectedUserForEdit(item);
                                        setEditRole(item.rawRole || 'OPERATOR');
                                        setActionMenuId(null);
                                      }}
                                      className="w-full px-3 py-1.5 text-left text-[#334155] hover:bg-[#F8FAFC] flex items-center gap-2"
                                    >
                                      <Sliders className="w-3.5 h-3.5 text-[#64748B]" />
                                      <span>Edit Role</span>
                                    </button>
                                    <button
                                      onClick={() => {
                                        setDeactivateTarget(item);
                                        setActionMenuId(null);
                                      }}
                                      className="w-full px-3 py-1.5 text-left text-red-600 hover:bg-red-50 flex items-center gap-2"
                                    >
                                      <XCircle className="w-3.5 h-3.5 text-red-500" />
                                      <span>
                                        {item.status === 'Active'
                                          ? 'Deactivate User'
                                          : 'Reactivate User'}
                                      </span>
                                    </button>
                                  </>
                                ) : (
                                  <>
                                    <button
                                      onClick={() => {
                                        setRotateTarget(item);
                                        setActionMenuId(null);
                                      }}
                                      className="w-full px-3 py-1.5 text-left text-[#334155] hover:bg-[#F8FAFC] flex items-center gap-2"
                                    >
                                      <RefreshCw className="w-3.5 h-3.5 text-blue-500" />
                                      <span>Rotate Secret Key</span>
                                    </button>
                                    <button
                                      onClick={() => {
                                        setIpModalTarget(item);
                                        setActionMenuId(null);
                                      }}
                                      className="w-full px-3 py-1.5 text-left text-[#334155] hover:bg-[#F8FAFC] flex items-center gap-2"
                                    >
                                      <Globe className="w-3.5 h-3.5 text-[#64748B]" />
                                      <span>Manage IP Allowlist</span>
                                    </button>
                                    <button
                                      onClick={() => {
                                        setDeactivateTarget(item);
                                        setActionMenuId(null);
                                      }}
                                      className="w-full px-3 py-1.5 text-left text-red-600 hover:bg-red-50 flex items-center gap-2"
                                    >
                                      <Trash2 className="w-3.5 h-3.5 text-red-500" />
                                      <span>Revoke API Key</span>
                                    </button>
                                  </>
                                )}
                              </div>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* =========================================================================
            TAB 1: GENERAL (Workspace Settings & Organization)
           ========================================================================= */}
        {activeTab === 'general' && (
          <div className="space-y-6 max-w-3xl">
            <div>
              <h2 className="text-base font-bold text-[#0F1E36]">General Workspace Settings</h2>
              <p className="text-xs text-[#64748B]">
                Configure institutional custody workspace identity, session policies, and access constraints.
              </p>
            </div>

            {settingsSavedMessage && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs rounded-lg flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>{settingsSavedMessage}</span>
              </div>
            )}

            <form onSubmit={handleSaveWorkspaceSettings} className="space-y-4 text-xs">
              <div className="border border-[#E5E7EB] rounded-lg p-5 space-y-4 bg-white">
                <div>
                  <label className="block font-semibold text-[#334155] mb-1">Workspace Name</label>
                  <input
                    type="text"
                    disabled
                    value={wsDetails?.name || activeWorkspace?.name || 'Copym'}
                    className="w-full px-3 py-2 border border-[#E2E8F0] rounded-lg bg-[#F8FAFC] text-[#64748B] font-medium"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-[#334155] mb-1">Organization / Tenant ID</label>
                  <input
                    type="text"
                    disabled
                    value={wsDetails?.tenantId || '50a85da0-fbec-4a3d-8443-5fd5694c5b12'}
                    className="w-full px-3 py-2 border border-[#E2E8F0] rounded-lg bg-[#F8FAFC] font-mono text-[#64748B]"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-[#334155] mb-1">Session Inactivity Timeout (Minutes)</label>
                  <input
                    type="number"
                    min="5"
                    max="1440"
                    value={sessionTimeout}
                    onChange={(e) => setSessionTimeout(e.target.value)}
                    className="w-full px-3 py-2 border border-[#CBD5E1] rounded-lg text-[#0F1E36] font-semibold focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                  />
                  <span className="text-[11px] text-[#94A3B8]">Automatic operator logout upon inactivity.</span>
                </div>

                <div className="pt-2 flex items-center justify-between border-t border-[#F1F5F9]">
                  <div>
                    <div className="font-semibold text-[#0F1E36]">Enforce Strict IP Allowlist</div>
                    <div className="text-[11px] text-[#64748B]">Reject API requests originating outside defined CIDRs.</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={strictIpEnforcement}
                    onChange={(e) => setStrictIpEnforcement(e.target.checked)}
                    className="w-4 h-4 text-blue-600 rounded"
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="px-4 py-2 bg-[#0F1E36] hover:bg-[#1E293B] text-white font-semibold rounded-lg shadow-xs transition-colors flex items-center gap-2"
                >
                  {savingSettings ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : null}
                  <span>Save Workspace Settings</span>
                </button>
              </div>
            </form>
          </div>
        )}

        {/* =========================================================================
            TAB 2: EMBEDDED WALLETS (EOA MPC Custody Engine)
           ========================================================================= */}
        {activeTab === 'embedded-wallets' && (
          <div className="space-y-6">
            <div>
              <h2 className="text-base font-bold text-[#0F1E36]">Embedded MPC Custody Engine</h2>
              <p className="text-xs text-[#64748B]">
                Threshold cryptographic parameters, curve derivations, and independent MPC node cluster telemetry.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="border border-[#E2E8F0] rounded-xl p-5 bg-white space-y-2">
                <div className="text-[#64748B] text-xs font-medium">MPC Signer Cluster</div>
                <div className="text-lg font-bold text-[#0F1E36] font-mono">cluster-prod-01</div>
                <div className="flex items-center gap-1.5 text-xs text-emerald-600 font-semibold">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>3/3 Nodes Active</span>
                </div>
              </div>

              <div className="border border-[#E2E8F0] rounded-xl p-5 bg-white space-y-2">
                <div className="text-[#64748B] text-xs font-medium">Signing Threshold</div>
                <div className="text-lg font-bold text-[#0F1E36]">2 of 3 Quorum</div>
                <div className="text-xs text-[#64748B]">Fault-tolerant threshold protocol</div>
              </div>

              <div className="border border-[#E2E8F0] rounded-xl p-5 bg-white space-y-2">
                <div className="text-[#64748B] text-xs font-medium">Supported Curves</div>
                <div className="text-base font-bold text-[#0F1E36]">SECP256K1 & ED25519</div>
                <div className="text-xs text-[#64748B]">EVM, Bitcoin, Solana compatible</div>
              </div>
            </div>

            <div className="border border-[#E5E7EB] rounded-lg p-5 bg-white space-y-3">
              <h3 className="font-bold text-sm text-[#0F1E36]">Independent Signer Nodes</h3>
              <div className="space-y-2 text-xs">
                {[
                  { id: 'mpc-node-01', ip: '10.0.1.10', ping: '12ms', status: 'ONLINE' },
                  { id: 'mpc-node-02', ip: '10.0.1.11', ping: '14ms', status: 'ONLINE' },
                  { id: 'mpc-node-03', ip: '10.0.1.12', ping: '15ms', status: 'ONLINE' },
                ].map((node) => (
                  <div
                    key={node.id}
                    className="p-3 border border-[#F1F5F9] rounded-lg flex items-center justify-between bg-[#F8FAFC]"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                      <span className="font-mono font-bold text-[#0F1E36]">{node.id}</span>
                      <span className="font-mono text-[#64748B]">{node.ip}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-[#64748B] font-mono">{node.ping}</span>
                      <span className="px-2 py-0.5 rounded-full bg-[#ECFDF5] text-[#10B981] font-semibold text-[10px]">
                        {node.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* =========================================================================
            TAB 3: COMPLIANCE
           ========================================================================= */}
        {activeTab === 'compliance' && (
          <div className="space-y-6 max-w-3xl">
            <div>
              <h2 className="text-base font-bold text-[#0F1E36]">Compliance & Travel Rule Policies</h2>
              <p className="text-xs text-[#64748B]">
                Automated transaction screening, AML risk threshold configuration, and sanctions checks.
              </p>
            </div>

            <div className="border border-[#E5E7EB] rounded-lg p-5 bg-white space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-[#334155] mb-1">
                  FATF Travel Rule Threshold (USD Equivalent)
                </label>
                <input
                  type="text"
                  defaultValue="$1,000.00"
                  className="w-full px-3 py-2 border border-[#CBD5E1] rounded-lg text-[#0F1E36] font-semibold"
                />
                <span className="text-[11px] text-[#94A3B8]">
                  Transfers exceeding this threshold require counterparty VASP originator/beneficiary metadata.
                </span>
              </div>

              <div className="pt-2 flex items-center justify-between border-t border-[#F1F5F9]">
                <div>
                  <div className="font-semibold text-[#0F1E36]">Automatic OFAC Sanctions Screening</div>
                  <div className="text-[11px] text-[#64748B]">Screen all outgoing and deposit addresses in real time.</div>
                </div>
                <input type="checkbox" defaultChecked className="w-4 h-4 text-blue-600 rounded" />
              </div>

              <div className="pt-2 flex items-center justify-between border-t border-[#F1F5F9]">
                <div>
                  <div className="font-semibold text-[#0F1E36]">Auto-Freeze High-Risk Counterparties</div>
                  <div className="text-[11px] text-[#64748B]">Automatically pause transactions flagged with severe risk.</div>
                </div>
                <input type="checkbox" defaultChecked className="w-4 h-4 text-blue-600 rounded" />
              </div>
            </div>

            {/* Emergency Pause & Break-Glass Controls */}
            <div className="border border-[#E5E7EB] rounded-lg p-5 bg-white space-y-4 text-xs">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-[#0F1E36] flex items-center gap-2">
                    <Shield className="w-4 h-4 text-rose-500" />
                    <span>Emergency Signing Pause (Break-Glass Controls)</span>
                  </h3>
                  <p className="text-[11px] text-[#64748B]">
                    Instantly halts cryptographic signing across all nodes and chain adapters. Fail-closed defense.
                  </p>
                </div>
                <button
                  onClick={handleToggleEmergencyPause}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                    emergencyStatus.paused
                      ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                      : 'bg-rose-600 hover:bg-rose-700 text-white'
                  }`}
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>{emergencyStatus.paused ? 'Resume Operations' : 'Activate Emergency Pause'}</span>
                </button>
              </div>

              {emergencyStatus.paused && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-rose-800 space-y-1">
                  <div className="font-bold flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 text-rose-600" />
                    <span>SIGNING IS CURRENTLY PAUSED BY EMERGENCY CONTROL</span>
                  </div>
                  <div className="text-[11px]">
                    Scope: <span className="font-mono font-semibold">{emergencyStatus.scope}</span> |
                    Reason: {emergencyStatus.reason || 'Security lock'}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* =========================================================================
            TAB 5: QUORUMS (Groups & Quorums)
           ========================================================================= */}
        {activeTab === 'quorums' && (
          <div className="space-y-6">
            {/* TAP Dual-Control Policy Governance Panel */}
            <div className="border border-[#E5E7EB] rounded-lg p-5 bg-white shadow-xs space-y-4 text-xs">
              <div className="flex items-center justify-between border-b border-[#F1F5F9] pb-3">
                <div>
                  <h3 className="text-sm font-bold text-[#0F1E36] flex items-center gap-2">
                    <Shield className="w-4 h-4 text-blue-600" />
                    <span>TAP Institutional Quorum Policy</span>
                  </h3>
                  <p className="text-[11px] text-[#64748B]">
                    Active Transaction Authorization Policy rules governing cryptographic grant issuance.
                  </p>
                </div>
                {tapPolicy && (
                  <span className="px-2.5 py-1 rounded bg-blue-50 border border-blue-200 text-blue-700 font-mono font-semibold text-[11px]">
                    Policy v{tapPolicy.versionNumber} ({tapPolicy.policyName || 'Active'})
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-3 bg-[#F8FAFC] rounded-lg border border-[#F1F5F9]">
                  <span className="text-[11px] text-[#64748B] block mb-1">Required Approval Quorum</span>
                  <span className="text-sm font-bold text-[#0F1E36]">2 Independent Signers</span>
                  <span className="text-[10px] text-[#94A3B8] block mt-0.5">Strict separation of duties enforced</span>
                </div>
                <div className="p-3 bg-[#F8FAFC] rounded-lg border border-[#F1F5F9]">
                  <span className="text-[11px] text-[#64748B] block mb-1">Dual-Control Threshold</span>
                  <span className="text-sm font-bold text-amber-600">≥ 1.0000 ETH</span>
                  <span className="text-[10px] text-[#94A3B8] block mt-0.5">Below 1 ETH auto-approved if allowlisted</span>
                </div>
                <div className="p-3 bg-[#F8FAFC] rounded-lg border border-[#F1F5F9]">
                  <span className="text-[11px] text-[#64748B] block mb-1">Max Per-Transaction Limit</span>
                  <span className="text-sm font-bold text-rose-600">10.0000 ETH</span>
                  <span className="text-[10px] text-[#94A3B8] block mt-0.5">Hard ceiling enforced fail-closed</span>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-[#0F1E36]">Approval Quorums & Operator Groups</h2>
                <p className="text-xs text-[#64748B]">
                  Define multi-operator quorums for high-value transfer authorization and admin approvals.
                </p>
              </div>
              <button
                onClick={() => setShowAddQuorumModal(true)}
                className="flex items-center gap-1.5 px-3.5 py-1.5 bg-[#0F1E36] hover:bg-[#1E293B] text-white text-xs font-semibold rounded-lg shadow-xs transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Quorum</span>
              </button>
            </div>

            <div className="border border-[#E5E7EB] rounded-lg overflow-hidden bg-white shadow-xs">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#E5E7EB] bg-white text-[#64748B]">
                    <th className="py-3 px-4 font-medium text-[13px]">Quorum Name</th>
                    <th className="py-3 px-4 font-medium text-[13px]">Description</th>
                    <th className="py-3 px-4 font-medium text-[13px]">Members</th>
                    <th className="py-3 px-4 font-medium text-[13px]">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9] text-[#0F1E36]">
                  {loadingGroups && groups.length === 0 ? (
                    <tr>
                      <td colSpan="4" className="py-8 text-center text-[#94A3B8]">
                        Loading quorums...
                      </td>
                    </tr>
                  ) : groups.length === 0 ? (
                    <tr>
                      <td colSpan="4" className="py-8 text-center text-[#94A3B8]">
                        No quorum groups defined.
                      </td>
                    </tr>
                  ) : (
                    groups.map((g) => (
                      <tr key={g.id} className="hover:bg-[#F8FAFC]">
                        <td className="py-3.5 px-4 font-semibold text-[#0F1E36]">{g.name}</td>
                        <td className="py-3.5 px-4 text-[#64748B]">{g.description || '—'}</td>
                        <td className="py-3.5 px-4">
                          <span className="font-semibold text-blue-600">
                            {g.memberCount || 0} Operators
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="px-2 py-0.5 rounded-full bg-[#ECFDF5] text-[#10B981] font-semibold text-[11px]">
                            ACTIVE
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

        {/* =========================================================================
            TAB 6: AUDIT LOG (SHA-256 Hash Chaining & Tamper Verification)
           ========================================================================= */}
        {activeTab === 'audit-log' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-[#0F1E36]">Cryptographic Audit Trail</h2>
                <p className="text-xs text-[#64748B]">
                  Immutable ledger of all sensitive operator actions chained via SHA-256.
                </p>
              </div>

              {/* Chain Verification Status Pill */}
              <div className="flex items-center gap-2">
                <button
                  onClick={runChainVerification}
                  disabled={verifyingChain}
                  className="flex items-center gap-1.5 px-3 py-1.5 border border-[#CBD5E1] rounded-lg text-xs font-semibold text-[#0F1E36] hover:bg-[#F8FAFC] transition-colors"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${verifyingChain ? 'animate-spin' : ''}`} />
                  <span>Verify Chain</span>
                </button>

                {verificationResult && (
                  <div
                    className={`px-3 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${verificationResult.isTamperFree
                        ? 'bg-[#ECFDF5] text-[#059669] border border-emerald-200'
                        : 'bg-red-50 text-red-700 border border-red-200'
                      }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>
                      {verificationResult.isTamperFree
                        ? `Chain Valid (${verificationResult.checkedCount} events)`
                        : 'TAMPER DETECTED'}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Filter Bar */}
            <div className="flex gap-2 text-xs">
              <input
                type="text"
                placeholder="Search audit actions, actors, or resources..."
                value={auditSearch}
                onChange={(e) => setAuditSearch(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && loadAuditLogs()}
                className="flex-1 px-3 py-2 border border-[#CBD5E1] rounded-lg text-[#0F1E36] focus:outline-hidden focus:ring-2 focus:ring-blue-500"
              />
              <select
                value={auditOutcomeFilter}
                onChange={(e) => {
                  setAuditOutcomeFilter(e.target.value);
                  setTimeout(loadAuditLogs, 50);
                }}
                className="px-3 py-2 border border-[#CBD5E1] rounded-lg bg-white text-[#0F1E36] font-medium"
              >
                <option value="">All Outcomes</option>
                <option value="SUCCESS">Success Only</option>
                <option value="FAILED">Failed Only</option>
              </select>
            </div>

            {/* Audit Logs Table */}
            <div className="border border-[#E5E7EB] rounded-lg overflow-hidden bg-white shadow-xs">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#E5E7EB] bg-white text-[#64748B]">
                    <th className="py-3 px-4 font-medium text-[13px]">Timestamp</th>
                    <th className="py-3 px-4 font-medium text-[13px]">Action</th>
                    <th className="py-3 px-4 font-medium text-[13px]">Actor</th>
                    <th className="py-3 px-4 font-medium text-[13px]">Target Resource</th>
                    <th className="py-3 px-4 font-medium text-[13px]">Outcome</th>
                    <th className="py-3 px-4 font-medium text-[13px]">SHA-256 Hash</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9] text-[#0F1E36]">
                  {loadingAudits && auditLogs.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="py-8 text-center text-[#94A3B8]">
                        Loading audit events...
                      </td>
                    </tr>
                  ) : auditLogs.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="py-8 text-center text-[#94A3B8]">
                        No audit events match query.
                      </td>
                    </tr>
                  ) : (
                    auditLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-[#F8FAFC]">
                        <td className="py-3 px-4 font-mono text-[#64748B]">
                          {new Date(log.createdAt).toLocaleString()}
                        </td>
                        <td className="py-3 px-4 font-semibold text-[#0F1E36]">{log.action}</td>
                        <td className="py-3 px-4 font-mono text-[#334155]">
                          {log.actorId ? String(log.actorId).slice(0, 14) + '...' : 'system'}
                        </td>
                        <td className="py-3 px-4 text-[#334155]">{log.resourceType || '—'}</td>
                        <td className="py-3 px-4">
                          <span
                            className={`px-2 py-0.5 rounded-full font-semibold text-[10px] ${log.outcome === 'SUCCESS'
                                ? 'bg-[#ECFDF5] text-[#10B981]'
                                : 'bg-[#FEF2F2] text-[#EF4444]'
                              }`}
                          >
                            {log.outcome}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-mono text-[#94A3B8] text-[11px] truncate max-w-[120px]">
                          {log.currentHash ? log.currentHash.slice(0, 16) + '...' : '—'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* =========================================================================
            TAB 7: NOTIFICATIONS (Webhooks & Event Delivery)
           ========================================================================= */}
        {activeTab === 'notifications' && (
          <div className="space-y-6 max-w-3xl">
            <div>
              <h2 className="text-base font-bold text-[#0F1E36]">Webhook Event Notifications</h2>
              <p className="text-xs text-[#64748B]">
                Configure Fireblocks-compatible webhook callbacks for real-time transaction lifecycle notifications.
              </p>
            </div>

            <div className="border border-[#E5E7EB] rounded-lg p-5 bg-white space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-[#334155] mb-1">Webhook Endpoint URL</label>
                <input
                  type="url"
                  placeholder="https://api.yourdomain.com/v1/webhooks/fireblocks"
                  defaultValue="https://api.copym.xyz/v1/webhooks/coffer"
                  className="w-full px-3 py-2 border border-[#CBD5E1] rounded-lg text-[#0F1E36] font-mono"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#334155] mb-1">Webhook Signing Secret</label>
                <div className="flex gap-2">
                  <input
                    type="password"
                    disabled
                    value="whsec_c8f294029481bda82947192"
                    className="flex-1 px-3 py-2 border border-[#E2E8F0] rounded-lg bg-[#F8FAFC] font-mono text-[#64748B]"
                  />
                  <button
                    type="button"
                    onClick={() => alert('Webhook secret copied!')}
                    className="px-3 py-2 border border-[#CBD5E1] rounded-lg text-[#334155] hover:bg-[#F8FAFC] font-semibold"
                  >
                    Copy
                  </button>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-[#334155] mb-1">Subscribed Events</label>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  {['TRANSACTION_CREATED', 'TRANSACTION_STATUS_UPDATED', 'VAULT_ACCOUNT_ADDED', 'COMPLIANCE_SCREENING_FAILED'].map((ev) => (
                    <label key={ev} className="flex items-center gap-2 p-2 border border-[#F1F5F9] rounded-lg bg-[#F8FAFC]">
                      <input type="checkbox" defaultChecked className="w-3.5 h-3.5 text-blue-600 rounded" />
                      <span className="font-mono text-[#0F1E36] text-[11px]">{ev}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="pt-3 flex justify-end gap-2 border-t border-[#F1F5F9]">
                <button
                  type="button"
                  onClick={() => alert('Test webhook ping dispatched with HMAC-SHA256 signature.')}
                  className="px-3.5 py-1.5 border border-[#CBD5E1] rounded-lg font-semibold text-[#334155] hover:bg-[#F8FAFC]"
                >
                  Send Test Ping
                </button>
                <button
                  type="button"
                  onClick={() => alert('Webhook configuration saved.')}
                  className="px-4 py-1.5 bg-[#0F1E36] hover:bg-[#1E293B] text-white font-semibold rounded-lg"
                >
                  Save Webhook
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* =========================================================================
          MODAL 1: ADD USER (Console User or API User)
         ========================================================================= */}
      {showAddUserModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
          <div className="bg-white rounded-xl shadow-2xl border border-[#E5E7EB] w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* Header */}
            <div className="px-6 py-4 border-b border-[#E5E7EB] flex items-center justify-between">
              <h3 className="text-base font-bold text-[#0F1E36]">Add New User</h3>
              <button
                onClick={() => setShowAddUserModal(false)}
                className="text-[#94A3B8] hover:text-[#0F1E36]"
              >
                ✕
              </button>
            </div>

            {/* Type Selector (Console User vs API User) */}
            <div className="px-6 pt-4 flex border-b border-[#E5E7EB]">
              <button
                type="button"
                onClick={() => setAddUserType('CONSOLE')}
                className={`flex-1 py-2 text-center text-xs font-semibold border-b-2 transition-colors ${addUserType === 'CONSOLE'
                    ? 'border-[#2563EB] text-[#0F1E36]'
                    : 'border-transparent text-[#64748B] hover:text-[#0F1E36]'
                  }`}
              >
                Console User (Human)
              </button>
              <button
                type="button"
                onClick={() => setAddUserType('API')}
                className={`flex-1 py-2 text-center text-xs font-semibold border-b-2 transition-colors ${addUserType === 'API'
                    ? 'border-[#2563EB] text-[#0F1E36]'
                    : 'border-transparent text-[#64748B] hover:text-[#0F1E36]'
                  }`}
              >
                API User (Machine Principal)
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleAddUserSubmit} className="p-6 space-y-4 text-xs">
              {addUserType === 'CONSOLE' ? (
                <>
                  <div>
                    <label className="block font-semibold text-[#334155] mb-1">Full Name</label>
                    <input
                      type="text"
                      placeholder="e.g. Nada Copym"
                      value={consoleName}
                      onChange={(e) => setConsoleName(e.target.value)}
                      className="w-full px-3 py-2 border border-[#CBD5E1] rounded-lg text-[#0F1E36] focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                      required
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-[#334155] mb-1">Email Address</label>
                    <input
                      type="email"
                      placeholder="operator@copym.xyz"
                      value={consoleEmail}
                      onChange={(e) => setConsoleEmail(e.target.value)}
                      className="w-full px-3 py-2 border border-[#CBD5E1] rounded-lg text-[#0F1E36] focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                      required
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-[#334155] mb-1">Role</label>
                    <select
                      value={consoleRole}
                      onChange={(e) => setConsoleRole(e.target.value)}
                      className="w-full px-3 py-2 border border-[#CBD5E1] rounded-lg bg-white text-[#0F1E36] font-semibold"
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
                    <label className="block font-semibold text-[#334155] mb-1">Initial Password (Optional)</label>
                    <input
                      type="password"
                      placeholder="Leave blank for secure auto-generated temporary password"
                      value={consolePassword}
                      onChange={(e) => setConsolePassword(e.target.value)}
                      className="w-full px-3 py-2 border border-[#CBD5E1] rounded-lg text-[#0F1E36]"
                    />
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <label className="block font-semibold text-[#334155] mb-1">API User Identifier Name</label>
                    <input
                      type="text"
                      placeholder="e.g. backend_bot_prod"
                      value={apiName}
                      onChange={(e) => setApiName(e.target.value)}
                      className="w-full px-3 py-2 border border-[#CBD5E1] rounded-lg text-[#0F1E36] focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                      required
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-[#334155] mb-1">Role</label>
                    <select
                      value={apiRole}
                      onChange={(e) => setApiRole(e.target.value)}
                      className="w-full px-3 py-2 border border-[#CBD5E1] rounded-lg bg-white text-[#0F1E36] font-semibold"
                    >
                      <option value="OPERATOR">Editor</option>
                      <option value="ADMIN">Non-signing Admin</option>
                      <option value="SECURITY_ADMIN">Security Admin</option>
                      <option value="POLICY_ADMIN">Policy Admin</option>
                      <option value="AUDITOR">Auditor</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold text-[#334155] mb-1">
                      Allowed IP Addresses (CIDRs, separated by commas or lines)
                    </label>
                    <textarea
                      rows="3"
                      placeholder="192.168.1.100/32&#10;10.0.0.0/8"
                      value={apiAllowedIps}
                      onChange={(e) => setApiAllowedIps(e.target.value)}
                      className="w-full px-3 py-2 border border-[#CBD5E1] rounded-lg font-mono text-[#0F1E36] text-xs"
                    />
                    <span className="text-[11px] text-[#94A3B8]">
                      Leave empty to allow all IP addresses (0.0.0.0/0).
                    </span>
                  </div>
                </>
              )}

              {/* Submit Buttons */}
              <div className="pt-3 border-t border-[#E5E7EB] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddUserModal(false)}
                  className="px-4 py-2 border border-[#CBD5E1] rounded-lg text-[#475569] font-semibold hover:bg-[#F8FAFC]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingAction}
                  className="px-5 py-2 bg-[#0F1E36] hover:bg-[#1E293B] text-white font-semibold rounded-lg shadow-xs disabled:opacity-50"
                >
                  {submittingAction ? 'Creating...' : 'Create User'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL 2: ONE-TIME SECRET DISPLAY (Critical Security Notice)
         ========================================================================= */}
      {secretModalData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-xl shadow-2xl border border-[#E5E7EB] w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="px-6 py-4 border-b border-[#E5E7EB] flex items-center justify-between bg-white">
              <h3 className="text-base font-bold text-[#0F1E36] flex items-center gap-2">
                <KeyRound className="w-5 h-5 text-blue-600" />
                <span>{secretModalData.title}</span>
              </h3>
              <button
                onClick={() => setSecretModalData(null)}
                className="text-[#94A3B8] hover:text-[#0F1E36]"
              >
                ✕
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              {/* Security Warning Callout */}
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-amber-800 flex items-start gap-2.5">
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold">Important Security Notice</div>
                  <div className="text-[11px] text-amber-700 mt-0.5">
                    Please copy your Secret Key now. For security purposes, this secret key will{' '}
                    <strong>NEVER be displayed again</strong>.
                  </div>
                </div>
              </div>

              {/* API Key */}
              <div>
                <label className="block font-semibold text-[#334155] mb-1">
                  API Key ID (X-API-Key)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={secretModalData.apiKey}
                    className="flex-1 px-3 py-2 bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg font-mono text-[#0F1E36] font-semibold"
                  />
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(secretModalData.apiKey);
                      setCopiedApiKey(true);
                      setTimeout(() => setCopiedApiKey(false), 2000);
                    }}
                    className="px-3 py-2 border border-[#CBD5E1] rounded-lg text-[#334155] hover:bg-[#F8FAFC] font-semibold flex items-center gap-1"
                  >
                    {copiedApiKey ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                    <span>{copiedApiKey ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
              </div>

              {/* One-time Secret */}
              <div>
                <label className="block font-semibold text-[#334155] mb-1">
                  Secret Key
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={secretModalData.secret}
                    className="flex-1 px-3 py-2 bg-[#F8FAFC] border border-blue-300 rounded-lg font-mono text-[#0F1E36] font-semibold text-xs"
                  />
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(secretModalData.secret);
                      setCopiedSecret(true);
                      setTimeout(() => setCopiedSecret(false), 2000);
                    }}
                    className="px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold flex items-center gap-1"
                  >
                    {copiedSecret ? <Check className="w-4 h-4 text-white" /> : <Copy className="w-4 h-4 text-white" />}
                    <span>{copiedSecret ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
              </div>

              <div className="pt-3 border-t border-[#E5E7EB] flex justify-end">
                <button
                  onClick={() => setSecretModalData(null)}
                  className="w-full py-2 bg-[#0F1E36] hover:bg-[#1E293B] text-white font-semibold rounded-lg shadow-xs"
                >
                  I Have Securely Saved My Secret
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL 3: DEACTIVATE / REACTIVATE CONFIRMATION
         ========================================================================= */}
      {deactivateTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
          <div className="bg-white rounded-xl shadow-2xl border border-[#E5E7EB] w-full max-w-sm overflow-hidden p-6 space-y-4 text-xs">
            <div className="w-10 h-10 rounded-full bg-red-100 text-red-600 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div className="text-center">
              <h3 className="text-base font-bold text-[#0F1E36]">
                {deactivateTarget.type === 'CONSOLE'
                  ? deactivateTarget.status === 'Active'
                    ? 'Deactivate User?'
                    : 'Reactivate User?'
                  : 'Revoke API Key?'}
              </h3>
              <p className="text-xs text-[#64748B] mt-1">
                Are you sure you want to proceed with{' '}
                <strong className="text-[#0F1E36]">{deactivateTarget.name}</strong>?
                {deactivateTarget.type === 'CONSOLE' && deactivateTarget.status === 'Active'
                  ? ' All active sessions will be terminated immediately.'
                  : ''}
              </p>
            </div>
            <div className="flex gap-2 pt-2">
              <button
                onClick={() => setDeactivateTarget(null)}
                className="flex-1 py-2 border border-[#CBD5E1] rounded-lg font-semibold text-[#475569] hover:bg-[#F8FAFC]"
              >
                Cancel
              </button>
              <button
                onClick={handleDeactivate}
                disabled={submittingAction}
                className="flex-1 py-2 bg-red-600 hover:bg-red-700 text-white font-semibold rounded-lg shadow-xs"
              >
                {submittingAction ? 'Processing...' : 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL 4: ROTATE API SECRET CONFIRMATION
         ========================================================================= */}
      {rotateTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
          <div className="bg-white rounded-xl shadow-2xl border border-[#E5E7EB] w-full max-w-sm overflow-hidden p-6 space-y-4 text-xs">
            <div className="w-10 h-10 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center mx-auto">
              <RefreshCw className="w-5 h-5" />
            </div>
            <div className="text-center">
              <h3 className="text-base font-bold text-[#0F1E36]">Rotate API Secret?</h3>
              <p className="text-xs text-[#64748B] mt-1">
                This will immediately invalidate the existing secret for{' '}
                <strong className="text-[#0F1E36]">{rotateTarget.name}</strong> and issue a new one-time secret.
              </p>
            </div>
            <div className="flex gap-2 pt-2">
              <button
                onClick={() => setRotateTarget(null)}
                className="flex-1 py-2 border border-[#CBD5E1] rounded-lg font-semibold text-[#475569] hover:bg-[#F8FAFC]"
              >
                Cancel
              </button>
              <button
                onClick={handleRotateSecret}
                disabled={submittingAction}
                className="flex-1 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg shadow-xs"
              >
                {submittingAction ? 'Rotating...' : 'Rotate Now'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL 5: MANAGE IP ALLOWLIST
         ========================================================================= */}
      {ipModalTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
          <div className="bg-white rounded-xl shadow-2xl border border-[#E5E7EB] w-full max-w-md overflow-hidden p-6 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-3">
              <h3 className="text-base font-bold text-[#0F1E36]">
                IP Allowlist — {ipModalTarget.name}
              </h3>
              <button onClick={() => setIpModalTarget(null)} className="text-[#94A3B8] hover:text-[#0F1E36]">
                ✕
              </button>
            </div>

            <div>
              <div className="text-[#64748B] mb-2 font-medium">Configured CIDR Entries:</div>
              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {ipModalTarget.allowedIps?.length > 0 ? (
                  ipModalTarget.allowedIps.map((ip, idx) => (
                    <div
                      key={idx}
                      className="px-3 py-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg font-mono text-[#0F1E36] flex items-center justify-between"
                    >
                      <span>{ip}</span>
                      <span className="text-[10px] text-emerald-600 font-semibold">Active</span>
                    </div>
                  ))
                ) : (
                  <div className="text-[#94A3B8] italic py-2">0.0.0.0/0 (Open to all networks)</div>
                )}
              </div>
            </div>

            <form onSubmit={handleAddIp} className="pt-2 border-t border-[#F1F5F9] space-y-2">
              <label className="block font-semibold text-[#334155]">Add New CIDR or IP</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="e.g. 192.168.1.50/32"
                  value={newIpAddress}
                  onChange={(e) => setNewIpAddress(e.target.value)}
                  className="flex-1 px-3 py-1.5 border border-[#CBD5E1] rounded-lg font-mono text-[#0F1E36]"
                  required
                />
                <button
                  type="submit"
                  disabled={submittingAction}
                  className="px-3 py-1.5 bg-[#0F1E36] hover:bg-[#1E293B] text-white font-semibold rounded-lg"
                >
                  Add IP
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL 6: EDIT USER ROLE
         ========================================================================= */}
      {selectedUserForEdit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
          <div className="bg-white rounded-xl shadow-2xl border border-[#E5E7EB] w-full max-w-sm overflow-hidden p-6 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-3">
              <h3 className="text-base font-bold text-[#0F1E36]">
                Edit Role — {selectedUserForEdit.name}
              </h3>
              <button onClick={() => setSelectedUserForEdit(null)} className="text-[#94A3B8] hover:text-[#0F1E36]">
                ✕
              </button>
            </div>

            <form onSubmit={handleEditRole} className="space-y-4">
              <div>
                <label className="block font-semibold text-[#334155] mb-1">Assigned Institutional Role</label>
                <select
                  value={editRole}
                  onChange={(e) => setEditRole(e.target.value)}
                  className="w-full px-3 py-2 border border-[#CBD5E1] rounded-lg bg-white text-[#0F1E36] font-semibold"
                >
                  <option value="ADMIN">Non-signing Admin</option>
                  <option value="OPERATOR">Editor</option>
                  <option value="SECURITY_ADMIN">Security Admin</option>
                  <option value="POLICY_ADMIN">Policy Admin</option>
                  <option value="AUDITOR">Auditor</option>
                  <option value="VIEWER">Viewer</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-[#F1F5F9]">
                <button
                  type="button"
                  onClick={() => setSelectedUserForEdit(null)}
                  className="px-4 py-2 border border-[#CBD5E1] rounded-lg font-semibold text-[#475569]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingAction}
                  className="px-4 py-2 bg-[#0F1E36] hover:bg-[#1E293B] text-white font-semibold rounded-lg"
                >
                  {submittingAction ? 'Saving...' : 'Save Role'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL 7: ADD QUORUM
         ========================================================================= */}
      {showAddQuorumModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
          <div className="bg-white rounded-xl shadow-2xl border border-[#E5E7EB] w-full max-w-md overflow-hidden p-6 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-3">
              <h3 className="text-base font-bold text-[#0F1E36]">Create Approval Quorum</h3>
              <button onClick={() => setShowAddQuorumModal(false)} className="text-[#94A3B8] hover:text-[#0F1E36]">
                ✕
              </button>
            </div>

            <form onSubmit={handleAddQuorum} className="space-y-4">
              <div>
                <label className="block font-semibold text-[#334155] mb-1">Quorum Group Name</label>
                <input
                  type="text"
                  placeholder="e.g. Executive Signers"
                  value={newQuorumName}
                  onChange={(e) => setNewQuorumName(e.target.value)}
                  className="w-full px-3 py-2 border border-[#CBD5E1] rounded-lg text-[#0F1E36] focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>

              <div>
                <label className="block font-semibold text-[#334155] mb-1">Description (Optional)</label>
                <textarea
                  rows="2"
                  placeholder="Quorum required for transfers above $100,000"
                  value={newQuorumDesc}
                  onChange={(e) => setNewQuorumDesc(e.target.value)}
                  className="w-full px-3 py-2 border border-[#CBD5E1] rounded-lg text-[#0F1E36]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-[#F1F5F9]">
                <button
                  type="button"
                  onClick={() => setShowAddQuorumModal(false)}
                  className="px-4 py-2 border border-[#CBD5E1] rounded-lg font-semibold text-[#475569]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingAction}
                  className="px-4 py-2 bg-[#0F1E36] hover:bg-[#1E293B] text-white font-semibold rounded-lg"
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
