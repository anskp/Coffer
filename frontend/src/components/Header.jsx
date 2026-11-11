import React from 'react';
import { Server, Activity, User, ExternalLink } from 'lucide-react';

export function Header({ workspaceName = 'Primary Treasury Workspace' }) {
  return (
    <header className="h-16 bg-[#121824] border-b border-[#222F47] px-6 flex items-center justify-between">
      <div className="flex items-center gap-4">
        <div className="text-sm font-semibold text-slate-200 flex items-center gap-2">
          <span className="text-slate-400">Workspace:</span>
          <span className="px-2.5 py-1 rounded bg-[#182133] border border-[#222F47] font-mono text-xs text-blue-300">
            {workspaceName}
          </span>
        </div>
        <div className="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs">
          <Activity className="w-3.5 h-3.5" />
          <span>Fireblocks API v2 Active</span>
        </div>
      </div>

      <div className="flex items-center gap-4">
        <a
          href="/v1/supported_assets"
          target="_blank"
          rel="noreferrer"
          className="text-xs text-slate-400 hover:text-slate-200 flex items-center gap-1 transition-colors"
        >
          <span>API Docs</span>
          <ExternalLink className="w-3 h-3" />
        </a>

        <div className="h-4 w-px bg-[#222F47]"></div>

        <div className="flex items-center gap-2 text-sm text-slate-300">
          <div className="w-7 h-7 rounded-full bg-blue-600/30 border border-blue-500/40 flex items-center justify-center text-blue-300">
            <User className="w-4 h-4" />
          </div>
          <span className="font-medium text-xs">admin@coffer.local</span>
          <span className="text-[10px] uppercase font-mono px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30">
            ADMIN
          </span>
        </div>
      </div>
    </header>
  );
}

