/**
 * @file services/api.js
 * @description API client for COFFER Institutional Console.
 */

const BASE_URL = '/api/console';

export async function fetchDashboard() {
  const res = await fetch(`${BASE_URL}/dashboard`);
  if (!res.ok) throw new Error('Failed to fetch dashboard data');
  return res.json();
}

export async function fetchVaults() {
  const res = await fetch(`${BASE_URL}/vaults`);
  if (!res.ok) throw new Error('Failed to fetch vaults');
  return res.json();
}

export async function createVault(payload) {
  const res = await fetch(`${BASE_URL}/vaults`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('Failed to create vault');
  return res.json();
}

export async function addVaultAsset(vaultId, assetId) {
  const res = await fetch(`${BASE_URL}/vaults/${vaultId}/assets`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ assetId }),
  });
  if (!res.ok) throw new Error('Failed to add asset to vault');
  return res.json();
}

export async function fetchTransfers(search = '', status = 'ALL') {
  const query = new URLSearchParams();
  if (search) query.set('search', search);
  if (status && status !== 'ALL') query.set('status', status);

  const res = await fetch(`${BASE_URL}/transfers?${query.toString()}`);
  if (!res.ok) throw new Error('Failed to fetch transfers');
  return res.json();
}

export async function createTransfer(payload) {
  const res = await fetch(`${BASE_URL}/transfers`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errorJson = await res.json().catch(() => ({}));
    throw new Error(errorJson.message || 'Failed to submit transfer');
  }
  return res.json();
}

export async function fetchApprovals() {
  const res = await fetch(`${BASE_URL}/approvals`);
  if (!res.ok) throw new Error('Failed to fetch approvals');
  return res.json();
}

export async function submitApprovalAction(id, action, reason = '') {
  const res = await fetch(`${BASE_URL}/approvals/${id}/action`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, reason }),
  });
  if (!res.ok) throw new Error('Failed to submit approval vote');
  return res.json();
}

export async function fetchMpcCluster() {
  const res = await fetch(`${BASE_URL}/mpc-cluster`);
  if (!res.ok) throw new Error('Failed to fetch MPC cluster health');
  return res.json();
}

export async function triggerDkg(curve = 'SECP256K1') {
  const res = await fetch(`${BASE_URL}/mpc-cluster/dkg`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ curve }),
  });
  if (!res.ok) throw new Error('Failed to trigger DKG');
  return res.json();
}

export async function fetchAudits() {
  const res = await fetch(`${BASE_URL}/audits`);
  if (!res.ok) throw new Error('Failed to fetch audit events');
  return res.json();
}

export async function fetchSettings() {
  const res = await fetch(`${BASE_URL}/settings`);
  if (!res.ok) throw new Error('Failed to fetch settings');
  return res.json();
}

