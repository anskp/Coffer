/**
 * @file components/Vault3DIcon.jsx
 * @description Isometric 3D Vault Icon with hover rotation and spinning combination wheel.
 */

import React from 'react';

export function Vault3DIcon({ className = 'w-10 h-10' }) {
  return (
    <div className={`vault-3d-wrapper ${className} shrink-0`}>
      <div className="vault-3d-box w-full h-full">
        <svg viewBox="0 0 48 48" className="w-full h-full overflow-visible">
          <defs>
            <linearGradient id="vBodyGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#334155" />
              <stop offset="100%" stopColor="#0B132B" />
            </linearGradient>
          </defs>

          {/* Isometric Vault Side & Top Extrusion */}
          <path d="M10 11 L15 7 L39 7 L39 36 L34 41 Z" fill="#94A3B8" />

          {/* Front Door */}
          <rect x="8" y="11" width="27" height="29" rx="6" fill="url(#vBodyGrad)" />

          {/* Inner Rim */}
          <rect x="11.5" y="14.5" width="20" height="22" rx="3.5" fill="none" stroke="#64748B" strokeWidth="1.2" />

          {/* Rotating Vault Wheel */}
          <g className="vault-wheel-spin">
            <circle cx="24" cy="25" r="5.5" fill="none" stroke="#F8FAFC" strokeWidth="1.8" />
            <path
              d="M24 18 V32 M17 25 H31 M19.5 20.5 L28.5 29.5 M28.5 20.5 L19.5 29.5"
              stroke="#CBD5E1"
              strokeWidth="1.3"
              strokeLinecap="round"
            />
            <circle cx="24" cy="25" r="2" fill="#38BDF8" />
          </g>
        </svg>
      </div>
    </div>
  );
}

