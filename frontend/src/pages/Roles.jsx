/**
 * @file pages/Roles.jsx
 * @description Roles & Granular Permissions Matrix Screen.
 * Uses clean line-based institutional design with high-contrast visible typography and zero black card styles.
 */

import React, { useState, useEffect } from 'react';
import { ShieldCheck, Lock, RefreshCw } from 'lucide-react';
import { fetchRoles, fetchPermissions } from '../services/api';

export function Roles() {
  const [roles, setRoles] = useState([]);
  const [permissions, setPermissions] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        setLoading(true);
        const [rData, pData] = await Promise.all([fetchRoles(), fetchPermissions()]);
        setRoles(Array.isArray(rData) ? rData : []);
        setPermissions(Array.isArray(pData) ? pData : []);
      } catch (err) {
        console.error('Failed to load roles/permissions:', err);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  return (
    <div className="p-8 space-y-6 max-w-7xl mx-auto select-none">
      {/* Header Row */}
      <div className="pb-4 border-b border-[#E5E7EB]">
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#0F1E36] flex items-center gap-2.5">
          <ShieldCheck className="w-6 h-6 text-emerald-600" />
          <span>Roles & Granular Permissions Matrix</span>
        </h1>
        <p className="text-xs sm:text-sm text-[#64748B] mt-1">
          Cryptographically enforced RBAC model gating API endpoints and operational custody workflows.
        </p>
      </div>

      {loading ? (
        <div className="py-20 text-center text-[#64748B] bg-white rounded-xl border border-[#E5E7EB]">
          <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-emerald-600" />
          <span className="text-xs font-mono">Loading RBAC definitions...</span>
        </div>
      ) : (
        <div className="space-y-6">
          {/* System Roles Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {roles.map((r) => (
              <div
                key={r.role}
                className="bg-white border border-[#E5E7EB] rounded-xl p-5 space-y-3 shadow-xs hover:border-emerald-300 transition-colors"
              >
                <div className="flex items-center justify-between pb-2 border-b border-[#E5E7EB]">
                  <span className="font-bold text-[#0F1E36] text-sm">{r.name}</span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-blue-50 text-blue-700 border border-blue-200">
                    {r.role}
                  </span>
                </div>
                <p className="text-xs text-[#64748B] leading-relaxed">{r.description}</p>
                <div className="pt-2 border-t border-[#E5E7EB]">
                  <span className="text-[10px] text-[#64748B] uppercase tracking-wider block mb-1 font-semibold">
                    Granted Permissions ({r.permissions?.length || 0})
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {r.permissions?.map((p) => (
                      <span
                        key={p}
                        className="px-2 py-0.5 rounded bg-slate-100 text-[10px] font-mono text-slate-700"
                      >
                        {p}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Granular Permissions Catalog */}
          <div className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden shadow-xs">
            <div className="px-6 py-4 border-b border-[#E5E7EB] bg-[#F8FAFC]">
              <h2 className="text-sm font-bold text-[#0F1E36] flex items-center gap-2">
                <Lock className="w-4 h-4 text-emerald-600" />
                <span>Full Granular Permissions Catalog</span>
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAFAFA] border-b border-[#E5E7EB] text-[#64748B] uppercase text-[10px] tracking-wider font-semibold">
                  <tr>
                    <th className="py-3 px-6">Permission Code</th>
                    <th className="py-3 px-6">Operational Category</th>
                    <th className="py-3 px-6">Authorization Scope & Description</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9] text-[#0F1E36]">
                  {permissions.map((p) => (
                    <tr key={p.code} className="hover:bg-[#F8FAFC] transition-colors">
                      <td className="py-3 px-6 font-mono font-bold text-emerald-700">{p.code}</td>
                      <td className="py-3 px-6">
                        <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-slate-100 text-slate-700 font-semibold">
                          {p.category}
                        </span>
                      </td>
                      <td className="py-3 px-6 text-[#64748B]">{p.description}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
