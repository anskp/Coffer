/**
 * @file components/Vault3DIcon.jsx
 * @description 3D Glossy Blue Institutional Vault Icon matching user-provided asset.
 */

import React from 'react';

export function Vault3DIcon({ className = 'w-10 h-10' }) {
  return (
    <div className={`vault-3d-wrapper ${className} shrink-0`}>
      <img
        src="/vault-3d.png"
        alt="Institutional Vault"
        className="vault-3d-box w-full h-full object-contain filter drop-shadow-sm select-none"
        draggable={false}
      />
    </div>
  );
}
