/**
 * @file pages/Groups.jsx
 * @description Operator Groups, Team Organization, and Quorum Participants.
 * Uses clean line-based institutional design with high-contrast visible typography and zero black card styles.
 */

import React, { useState, useEffect } from 'react';
import { Users2, Plus, Trash2, UserPlus, RefreshCw, AlertCircle, Shield } from 'lucide-react';
import { fetchGroups, createGroup, deleteGroup, fetchUsers, addGroupMember, removeGroupMember } from '../services/api';
import { useAuth } from '../context/AuthContext';

export function Groups() {
  const { hasPermission } = useAuth();
  const canManage = hasPermission('roles:manage');

  const [groups, setGroups] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  const loadData = async () => {
    try {
      setLoading(true);
      const [gData, uData] = await Promise.all([fetchGroups(), fetchUsers()]);
      setGroups(Array.isArray(gData) ? gData : []);
      setUsers(Array.isArray(uData?.data) ? uData.data : []);
    } catch (err) {
      console.error('Failed to load groups:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      setActionLoading(true);
      await createGroup({ name, description });
      setShowCreateModal(false);
      setName('');
      setDescription('');
      loadData();
    } catch (err) {
      alert(`Failed to create group: ${err.message}`);
    } finally {
      setActionLoading(false);
    }
  };

  const handleDelete = async (groupId) => {
    if (!confirm('Are you sure you want to delete this group?')) return;
    try {
      await deleteGroup(groupId);
      loadData();
    } catch (err) {
      alert(`Failed to delete group: ${err.message}`);
    }
  };

  return (
    <div className="p-8 space-y-6 max-w-7xl mx-auto select-none">
      {/* Header Row */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-[#E5E7EB]">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#0F1E36] flex items-center gap-2.5">
            <Users2 className="w-6 h-6 text-purple-600" />
            <span>Operator Groups & Quorum Teams</span>
          </h1>
          <p className="text-xs sm:text-sm text-[#64748B] mt-1">
            Organize institutional signers, approval tiers, and operational custody desk teams.
          </p>
        </div>

        {canManage && (
          <button
            onClick={() => setShowCreateModal(true)}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg shadow-sm transition-all self-start md:self-auto cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Create Group</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {loading ? (
          <div className="col-span-full py-20 text-center text-[#64748B] bg-white rounded-xl border border-[#E5E7EB]">
            <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-purple-600" />
            <span className="text-xs font-mono">Loading groups...</span>
          </div>
        ) : groups.length === 0 ? (
          <div className="col-span-full py-16 text-center text-[#64748B] bg-white border border-dashed border-[#CBD5E1] rounded-2xl text-xs">
            No operator groups created yet. Groups help structure multi-person policy approvals.
          </div>
        ) : (
          groups.map((g) => (
            <div
              key={g.id}
              className="bg-white border border-[#E5E7EB] rounded-xl p-5 space-y-3 shadow-xs hover:border-purple-300 transition-colors flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between pb-2 border-b border-[#E5E7EB]">
                  <h3 className="font-bold text-[#0F1E36] text-sm">{g.name}</h3>
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-purple-50 text-purple-700 border border-purple-200">
                    {g.memberCount || 0} Members
                  </span>
                </div>
                <p className="text-xs text-[#64748B] mt-2 leading-relaxed">
                  {g.description || 'No description provided.'}
                </p>
              </div>

              <div className="pt-3 border-t border-[#E5E7EB] flex items-center justify-between text-xs">
                <span className="text-[11px] text-[#64748B] font-mono">
                  Created {new Date(g.createdAt).toLocaleDateString()}
                </span>
                {canManage && (
                  <button
                    onClick={() => handleDelete(g.id)}
                    className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                    title="Delete Group"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {showCreateModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#CBD5E1] rounded-2xl p-6 w-full max-w-md shadow-2xl space-y-4">
            <h2 className="text-base font-bold text-[#0F1E36] flex items-center gap-2">
              <Users2 className="w-5 h-5 text-purple-600" />
              <span>Create Operator Group</span>
            </h2>

            <form onSubmit={handleCreate} className="space-y-4 pt-1">
              <div>
                <label className="block text-xs font-semibold text-[#0F1E36] mb-1.5">Group Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Treasury Signers Tier 1"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg px-3 py-2 text-xs text-[#0F1E36] focus:outline-hidden focus:border-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0F1E36] mb-1.5">Description</label>
                <textarea
                  rows={3}
                  placeholder="Operational responsibilities and approval policy scope..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg px-3 py-2 text-xs text-[#0F1E36] focus:outline-hidden focus:border-blue-600"
                />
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
                  disabled={actionLoading}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg shadow-sm transition-all cursor-pointer"
                >
                  {actionLoading ? 'Creating...' : 'Create Group'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
