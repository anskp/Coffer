/**
 * @file pages/Users.jsx
 * @description Institutional Operators & Identity Screen.
 * Uses clean line-based institutional design with high-contrast visible typography and zero black card styles.
 */

import React, { useState, useEffect } from 'react';
import {
  Users as UsersIcon,
  UserPlus,
  Search,
  Filter,
  CheckCircle2,
  XCircle,
  RefreshCw,
  AlertTriangle,
  Building2,
} from 'lucide-react';
import {
  fetchUsers,
  createUser,
  deactivateUser,
  reactivateUser,
} from '../services/api';
import { useAuth } from '../context/AuthContext';

export function Users() {
  const { hasPermission } = useAuth();
  const canManageUsers = hasPermission('users:manage');

  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [deactivateModalUser, setDeactivateModalUser] = useState(null);

  // Invite Form
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteRole, setInviteRole] = useState('OPERATOR');
  const [invitePassword, setInvitePassword] = useState('');
  const [inviteError, setInviteError] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  const loadUsers = async () => {
    try {
      setLoading(true);
      const params = {};
      if (search) params.search = search;
      if (roleFilter) params.role = roleFilter;
      const res = await fetchUsers(params);
      setUsers(Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : []);
    } catch (err) {
      console.error('Failed to load users:', err);
      setUsers([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, [roleFilter]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    loadUsers();
  };

  const handleInvite = async (e) => {
    e.preventDefault();
    setInviteError('');

    if (!inviteEmail || !inviteEmail.includes('@')) {
      setInviteError('Please provide a valid institutional email address.');
      return;
    }

    try {
      setActionLoading(true);
      await createUser({
        email: inviteEmail,
        name: inviteName || inviteEmail.split('@')[0],
        role: inviteRole,
        password: invitePassword || undefined,
      });

      setShowInviteModal(false);
      setInviteEmail('');
      setInviteName('');
      setInviteRole('OPERATOR');
      setInvitePassword('');
      loadUsers();
    } catch (err) {
      setInviteError(err.message || 'Failed to issue operator invitation');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeactivate = async () => {
    if (!deactivateModalUser) return;
    try {
      setActionLoading(true);
      await deactivateUser(deactivateModalUser.id);
      setDeactivateModalUser(null);
      loadUsers();
    } catch (err) {
      alert(`Deactivation failed: ${err.message}`);
    } finally {
      setActionLoading(false);
    }
  };

  const handleReactivate = async (userId) => {
    try {
      await reactivateUser(userId);
      loadUsers();
    } catch (err) {
      alert(`Reactivation failed: ${err.message}`);
    }
  };

  return (
    <div className="p-8 space-y-6 max-w-7xl mx-auto select-none">
      {/* Header Row */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-[#E5E7EB]">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#0F1E36] flex items-center gap-2.5">
            <UsersIcon className="w-6 h-6 text-blue-600" />
            <span>Institutional Operators & Identity</span>
          </h1>
          <p className="text-xs sm:text-sm text-[#64748B] mt-1">
            Manage authorized users, role-based access control, operator status, and active sessions.
          </p>
        </div>

        {canManageUsers && (
          <button
            onClick={() => setShowInviteModal(true)}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg shadow-sm shadow-blue-600/20 transition-all self-start md:self-auto cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>Invite Operator</span>
          </button>
        )}
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white border border-[#E5E7EB] rounded-xl p-3 shadow-xs">
        <form onSubmit={handleSearchSubmit} className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by email or name..."
            className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg pl-9 pr-3 py-1.5 text-xs text-[#0F1E36] placeholder-slate-400 focus:outline-hidden focus:border-blue-600 focus:bg-white"
          />
        </form>

        <div className="flex items-center gap-2.5 w-full sm:w-auto">
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg px-3 py-1.5 text-xs text-[#0F1E36] focus:outline-hidden focus:border-blue-600"
          >
            <option value="">All Roles</option>
            <option value="OWNER">Owner</option>
            <option value="ADMIN">Admin</option>
            <option value="SECURITY_ADMIN">Security Admin</option>
            <option value="POLICY_ADMIN">Policy Admin</option>
            <option value="OPERATOR">Operator</option>
            <option value="AUDITOR">Auditor</option>
            <option value="VIEWER">Viewer</option>
          </select>

          <button
            onClick={loadUsers}
            className="p-2 rounded-lg bg-white border border-[#CBD5E1] text-slate-600 hover:text-blue-600 transition-colors cursor-pointer"
            title="Refresh Users"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-blue-600' : ''}`} />
          </button>
        </div>
      </div>

      {/* Users Table */}
      <div className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#FAFAFA] border-b border-[#E5E7EB] text-[#64748B] uppercase text-[10px] tracking-wider font-semibold">
              <tr>
                <th className="py-3.5 px-6">Operator</th>
                <th className="py-3.5 px-6">System Role</th>
                <th className="py-3.5 px-6">Status</th>
                <th className="py-3.5 px-6">Workspaces</th>
                <th className="py-3.5 px-6">Created</th>
                {canManageUsers && <th className="py-3.5 px-6 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9] text-[#0F1E36]">
              {loading && users.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-[#64748B]">
                    <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-blue-600" />
                    <span>Loading institutional operators...</span>
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-[#64748B]">
                    No operators found matching criteria.
                  </td>
                </tr>
              ) : (
                users.map((u) => (
                  <tr key={u.id} className="hover:bg-[#F8FAFC] transition-colors">
                    <td className="py-3.5 px-6">
                      <div className="font-bold text-[#0F1E36]">{u.name || u.email.split('@')[0]}</div>
                      <div className="font-mono text-[#64748B] text-[11px]">{u.email}</div>
                    </td>
                    <td className="py-3.5 px-6">
                      <span className="font-mono px-2 py-0.5 rounded text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                        {u.role}
                      </span>
                    </td>
                    <td className="py-3.5 px-6">
                      {u.status === 'ACTIVE' ? (
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                          <span>ACTIVE</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                          <XCircle className="w-3 h-3 text-rose-600" />
                          <span>DEACTIVATED</span>
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-6 font-mono text-slate-600">
                      {u.workspaces?.length > 0 ? (
                        u.workspaces.map((w) => w.workspaceName || 'Primary').join(', ')
                      ) : (
                        <span className="text-slate-400">Global</span>
                      )}
                    </td>
                    <td className="py-3.5 px-6 font-mono text-slate-500">
                      {new Date(u.createdAt).toLocaleDateString()}
                    </td>
                    {canManageUsers && (
                      <td className="py-3.5 px-6 text-right">
                        {u.status === 'ACTIVE' ? (
                          <button
                            onClick={() => setDeactivateModalUser(u)}
                            className="px-2.5 py-1 rounded bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[11px] font-semibold transition-colors cursor-pointer"
                          >
                            Deactivate
                          </button>
                        ) : (
                          <button
                            onClick={() => handleReactivate(u.id)}
                            className="px-2.5 py-1 rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-[11px] font-semibold transition-colors cursor-pointer"
                          >
                            Reactivate
                          </button>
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

      {/* Invite Modal */}
      {showInviteModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#CBD5E1] rounded-2xl p-6 w-full max-w-md shadow-2xl space-y-4">
            <h2 className="text-base font-bold text-[#0F1E36] flex items-center gap-2">
              <UserPlus className="w-5 h-5 text-blue-600" />
              <span>Invite New Institutional Operator</span>
            </h2>

            {inviteError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-rose-700 text-xs">
                {inviteError}
              </div>
            )}

            <form onSubmit={handleInvite} className="space-y-3 pt-1">
              <div>
                <label className="block text-xs font-semibold text-[#0F1E36] mb-1">Email Address</label>
                <input
                  type="email"
                  required
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="operator@institution.com"
                  className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg px-3 py-2 text-xs text-[#0F1E36] focus:outline-hidden focus:border-blue-600 font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0F1E36] mb-1">Full Name</label>
                <input
                  type="text"
                  value={inviteName}
                  onChange={(e) => setInviteName(e.target.value)}
                  placeholder="Sarah Chen"
                  className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg px-3 py-2 text-xs text-[#0F1E36] focus:outline-hidden focus:border-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0F1E36] mb-1">Initial System Role</label>
                <select
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value)}
                  className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg px-3 py-2 text-xs text-[#0F1E36] focus:outline-hidden focus:border-blue-600"
                >
                  <option value="OPERATOR">Operator (Initiates Transfers & Provisions Vaults)</option>
                  <option value="ADMIN">Administrator (Full Workspace Governance)</option>
                  <option value="SECURITY_ADMIN">Security Admin (API Principals & IP Allowlists)</option>
                  <option value="POLICY_ADMIN">Policy Admin (TAP Quorums & Limits)</option>
                  <option value="AUDITOR">Auditor (Immutable Audit & Compliance Read-Only)</option>
                  <option value="VIEWER">Viewer (Read-Only Balance Inspection)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0F1E36] mb-1">Initial Password (Optional)</label>
                <input
                  type="password"
                  value={invitePassword}
                  onChange={(e) => setInvitePassword(e.target.value)}
                  placeholder="Leave empty for auto-generated temporary key"
                  className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg px-3 py-2 text-xs text-[#0F1E36] focus:outline-hidden focus:border-blue-600"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#E5E7EB]">
                <button
                  type="button"
                  onClick={() => setShowInviteModal(false)}
                  className="px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold shadow-sm transition-all cursor-pointer"
                >
                  {actionLoading ? 'Inviting...' : 'Create & Issue Invitation'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Deactivate Confirmation Modal */}
      {deactivateModalUser && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#CBD5E1] rounded-2xl p-6 w-full max-w-md shadow-2xl space-y-4">
            <h2 className="text-base font-bold text-rose-600 flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-rose-600" />
              <span>Confirm Operator Deactivation</span>
            </h2>

            <p className="text-xs text-[#0F1E36] leading-relaxed">
              Are you sure you want to deactivate operator{' '}
              <span className="font-bold text-slate-900">{deactivateModalUser.email}</span>?
            </p>

            <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-rose-700 text-xs">
              <strong>Security Invariant:</strong> All active sessions for this operator will be
              immediately revoked. The operator will be blocked from logging in or calling any custody APIs.
            </div>

            <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#E5E7EB]">
              <button
                type="button"
                onClick={() => setDeactivateModalUser(null)}
                className="px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeactivate}
                disabled={actionLoading}
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-semibold shadow-sm transition-all cursor-pointer"
              >
                {actionLoading ? 'Deactivating...' : 'Confirm Deactivation'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
