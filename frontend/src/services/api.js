/**
 * @file services/api.js
 * @description API client for COFFER Institutional Console and Administrative Modules.
 */

const BASE_URL = '/api/console';

function getAuthHeaders() {
  const token = localStorage.getItem('coffer_access_token');
  const userStr = localStorage.getItem('coffer_user');
  const wsStr = localStorage.getItem('coffer_workspace');
  let tenantId = null;
  let workspaceId = null;
  try {
    if (userStr) tenantId = JSON.parse(userStr).tenantId;
    if (wsStr) workspaceId = JSON.parse(wsStr).id;
  } catch {}

  return {
    'Content-Type': 'application/json',
    ...(token && { Authorization: `Bearer ${token}` }),
    ...(tenantId && { 'x-tenant-id': tenantId }),
    ...(workspaceId && { 'x-workspace-id': workspaceId }),
  };
}

/* =========================================================================
   DASHBOARD & OVERVIEW
   ========================================================================= */
export async function fetchDashboard() {
  const res = await fetch(`${BASE_URL}/dashboard`, { headers: getAuthHeaders() });
  if (!res.ok) throw new Error('Failed to fetch dashboard data');
  return res.json();
}

/* =========================================================================
   VAULTS & WALLETS
   ========================================================================= */
export async function fetchAssets() {
  const res = await fetch(`${BASE_URL}/assets`, { headers: getAuthHeaders() });
  if (!res.ok) throw new Error('Failed to fetch assets');
  return res.json();
}

export async function syncBalances() {
  const res = await fetch(`${BASE_URL}/sync`, {
    method: 'POST',
    headers: getAuthHeaders(),
  });
  if (!res.ok) throw new Error('Failed to synchronize on-chain balances');
  return res.json();
}

export async function fetchVaults() {
  const res = await fetch(`${BASE_URL}/vaults`, { headers: getAuthHeaders() });
  if (!res.ok) throw new Error('Failed to fetch vaults');
  return res.json();
}

export async function createVault(payload) {
  const res = await fetch(`${BASE_URL}/vaults`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('Failed to create vault');
  return res.json();
}

export async function addVaultAsset(vaultId, assetId) {
  const res = await fetch(`${BASE_URL}/vaults/${vaultId}/assets`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({ assetId }),
  });
  if (!res.ok) throw new Error('Failed to add asset to vault');
  return res.json();
}

/* =========================================================================
   TRANSFERS & APPROVALS
   ========================================================================= */
export async function fetchTransfers(search = '', status = 'ALL') {
  const query = new URLSearchParams();
  if (search) query.set('search', search);
  if (status && status !== 'ALL') query.set('status', status);

  const res = await fetch(`${BASE_URL}/transfers?${query.toString()}`, { headers: getAuthHeaders() });
  if (!res.ok) throw new Error('Failed to fetch transfers');
  return res.json();
}

export async function createTransfer(payload) {
  const res = await fetch(`${BASE_URL}/transfers`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errorJson = await res.json().catch(() => ({}));
    throw new Error(errorJson.message || 'Failed to submit transfer');
  }
  return res.json();
}

export async function fetchApprovals() {
  const res = await fetch(`${BASE_URL}/approvals`, { headers: getAuthHeaders() });
  if (!res.ok) throw new Error('Failed to fetch approvals');
  return res.json();
}

export async function submitApprovalAction(id, action, reason = '') {
  const res = await fetch(`${BASE_URL}/approvals/${id}/action`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({ action, reason }),
  });
  if (!res.ok) throw new Error('Failed to submit approval vote');
  return res.json();
}

/* =========================================================================
   MPC CLUSTER
   ========================================================================= */
export async function fetchMpcCluster() {
  const res = await fetch(`${BASE_URL}/mpc-cluster`, { headers: getAuthHeaders() });
  if (!res.ok) throw new Error('Failed to fetch MPC cluster health');
  return res.json();
}

export async function triggerDkg(curve = 'SECP256K1') {
  const res = await fetch(`${BASE_URL}/mpc-cluster/dkg`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({ curve }),
  });
  if (!res.ok) throw new Error('Failed to trigger DKG');
  return res.json();
}

/* =========================================================================
   PART 1: WORKSPACES & SETTINGS
   ========================================================================= */
export async function fetchWorkspaces() {
  const res = await fetch('/v1/workspaces', { headers: getAuthHeaders() });
  if (!res.ok) throw new Error('Failed to fetch workspaces');
  return res.json();
}

export async function fetchWorkspaceDetails(workspaceId) {
  const res = await fetch(`/v1/workspaces/${workspaceId}`, { headers: getAuthHeaders() });
  if (!res.ok) throw new Error('Failed to fetch workspace details');
  return res.json();
}

export async function updateWorkspace(workspaceId, payload) {
  const res = await fetch(`/v1/workspaces/${workspaceId}`, {
    method: 'PATCH',
    headers: getAuthHeaders(),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('Failed to update workspace');
  return res.json();
}

export async function fetchWorkspaceSettings(workspaceId) {
  const res = await fetch(`/v1/workspaces/${workspaceId}/settings`, { headers: getAuthHeaders() });
  if (!res.ok) throw new Error('Failed to fetch workspace settings');
  return res.json();
}

export async function updateWorkspaceSettings(workspaceId, payload) {
  const res = await fetch(`/v1/workspaces/${workspaceId}/settings`, {
    method: 'PATCH',
    headers: getAuthHeaders(),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('Failed to update workspace settings');
  return res.json();
}

/* =========================================================================
   PART 1: USERS & LIFECYCLE
   ========================================================================= */
export async function fetchUsers(params = {}) {
  const query = new URLSearchParams(params).toString();
  const res = await fetch(`/v1/users?${query}`, { headers: getAuthHeaders() });
  if (!res.ok) throw new Error('Failed to fetch users');
  return res.json();
}

export async function fetchCrmUsers() {
  const res = await fetch('/v1/users/crm', { headers: getAuthHeaders() });
  if (!res.ok) throw new Error('Failed to fetch CRM users');
  return res.json();
}

export async function createUser(payload) {
  const res = await fetch('/v1/users', {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || 'Failed to create user');
  }
  return res.json();
}

export async function updateUser(userId, payload) {
  const res = await fetch(`/v1/users/${userId}`, {
    method: 'PATCH',
    headers: getAuthHeaders(),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('Failed to update user');
  return res.json();
}

export async function deactivateUser(userId) {
  const res = await fetch(`/v1/users/${userId}/deactivate`, {
    method: 'POST',
    headers: getAuthHeaders(),
  });
  if (!res.ok) throw new Error('Failed to deactivate user');
  return res.json();
}

export async function reactivateUser(userId) {
  const res = await fetch(`/v1/users/${userId}/reactivate`, {
    method: 'POST',
    headers: getAuthHeaders(),
  });
  if (!res.ok) throw new Error('Failed to reactivate user');
  return res.json();
}

/* =========================================================================
   PART 1: GROUPS & ROLES
   ========================================================================= */
export async function fetchGroups() {
  const res = await fetch('/v1/groups', { headers: getAuthHeaders() });
  if (!res.ok) throw new Error('Failed to fetch groups');
  return res.json();
}

export async function createGroup(payload) {
  const res = await fetch('/v1/groups', {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('Failed to create group');
  return res.json();
}

export async function updateGroup(groupId, payload) {
  const res = await fetch(`/v1/groups/${groupId}`, {
    method: 'PATCH',
    headers: getAuthHeaders(),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('Failed to update group');
  return res.json();
}

export async function deleteGroup(groupId) {
  const res = await fetch(`/v1/groups/${groupId}`, {
    method: 'DELETE',
    headers: getAuthHeaders(),
  });
  if (!res.ok) throw new Error('Failed to delete group');
  return res.json();
}

export async function addGroupMember(groupId, userId) {
  const res = await fetch(`/v1/groups/${groupId}/members`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({ userId }),
  });
  if (!res.ok) throw new Error('Failed to add group member');
  return res.json();
}

export async function removeGroupMember(groupId, userId) {
  const res = await fetch(`/v1/groups/${groupId}/members/${userId}`, {
    method: 'DELETE',
    headers: getAuthHeaders(),
  });
  if (!res.ok) throw new Error('Failed to remove group member');
  return res.json();
}

export async function fetchRoles() {
  const res = await fetch('/v1/roles', { headers: getAuthHeaders() });
  if (!res.ok) throw new Error('Failed to fetch roles');
  return res.json();
}

export async function fetchPermissions() {
  const res = await fetch('/v1/permissions', { headers: getAuthHeaders() });
  if (!res.ok) throw new Error('Failed to fetch permissions');
  return res.json();
}

/* =========================================================================
   PART 1: API PRINCIPALS & IP ALLOWLIST
   ========================================================================= */
export async function fetchApiPrincipals() {
  const res = await fetch('/v1/api_principals', { headers: getAuthHeaders() });
  if (!res.ok) throw new Error('Failed to fetch API principals');
  return res.json();
}

export async function createApiPrincipal(payload) {
  const res = await fetch('/v1/api_principals', {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || 'Failed to create API principal');
  }
  return res.json();
}

export async function rotateApiPrincipalSecret(principalId) {
  const res = await fetch(`/v1/api_principals/${principalId}/rotate`, {
    method: 'POST',
    headers: getAuthHeaders(),
  });
  if (!res.ok) throw new Error('Failed to rotate API principal secret');
  return res.json();
}

export async function revokeApiPrincipal(principalId) {
  const res = await fetch(`/v1/api_principals/${principalId}/revoke`, {
    method: 'POST',
    headers: getAuthHeaders(),
  });
  if (!res.ok) throw new Error('Failed to revoke API principal');
  return res.json();
}

export async function addIpAllowlist(principalId, ipOrCidr, description = '') {
  const res = await fetch(`/v1/api_principals/${principalId}/ip_allowlist`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({ ipOrCidr, description }),
  });
  if (!res.ok) throw new Error('Failed to add IP allowlist entry');
  return res.json();
}

export async function removeIpAllowlist(principalId, ipId) {
  const res = await fetch(`/v1/api_principals/${principalId}/ip_allowlist/${ipId}`, {
    method: 'DELETE',
    headers: getAuthHeaders(),
  });
  if (!res.ok) throw new Error('Failed to remove IP allowlist entry');
  return res.json();
}

/* =========================================================================
   PART 1: AUDIT TRAIL & TAMPER VERIFICATION
   ========================================================================= */
export async function fetchAuditLogs(params = {}) {
  const query = new URLSearchParams(params).toString();
  const res = await fetch(`/v1/audit_logs?${query}`, { headers: getAuthHeaders() });
  if (!res.ok) throw new Error('Failed to fetch audit logs');
  return res.json();
}

export async function verifyAuditChain() {
  const res = await fetch('/v1/audit_logs/verify_chain', { headers: getAuthHeaders() });
  if (!res.ok) throw new Error('Failed to verify audit hash chain');
  return res.json();
}

/* =========================================================================
   PART 1: HEALTH & TELEMETRY
   ========================================================================= */
export async function fetchSystemHealth() {
  const res = await fetch('/v1/system/health', { headers: getAuthHeaders() });
  if (!res.ok) throw new Error('Failed to fetch system telemetry');
  return res.json();
}

export async function fetchSettings() {
  const res = await fetch(`${BASE_URL}/settings`, { headers: getAuthHeaders() });
  if (!res.ok) throw new Error('Failed to fetch settings');
  return res.json();
}

/* =========================================================================
   PART 2: EXTERNAL WALLETS & DESTINATION ALLOWLIST
   ========================================================================= */
export async function fetchExternalWallets() {
  const res = await fetch('/v1/external_wallets', { headers: getAuthHeaders() });
  if (!res.ok) throw new Error('Failed to fetch external wallets');
  return res.json();
}

export async function createExternalWallet(name, customerRefId = null) {
  const res = await fetch('/v1/external_wallets', {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({ name, customerRefId }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || 'Failed to create external wallet');
  }
  return res.json();
}

export async function addExternalWalletAsset(walletId, assetId, address, tag = null) {
  const res = await fetch(`/v1/external_wallets/${walletId}/assets`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({ assetId, address, tag }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || 'Failed to add external asset');
  }
  return res.json();
}

export async function deleteExternalWallet(walletId) {
  const res = await fetch(`/v1/external_wallets/${walletId}`, {
    method: 'DELETE',
    headers: getAuthHeaders(),
  });
  if (!res.ok) throw new Error('Failed to delete external wallet');
  return res.json();
}

/* =========================================================================
   PART 2: CONSOLE WHITELISTED WALLETS & COUNTERPARTIES
   ========================================================================= */
export async function fetchWhitelistedWallets() {
  const res = await fetch(`${BASE_URL}/whitelisted-wallets`, { headers: getAuthHeaders() });
  if (!res.ok) throw new Error('Failed to fetch whitelisted wallets');
  return res.json();
}

export async function createWhitelistedWallet(payload) {
  const res = await fetch(`${BASE_URL}/whitelisted-wallets`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || err.message || 'Failed to create whitelisted wallet');
  }
  return res.json();
}

export async function addWhitelistedWalletAsset(walletId, payload) {
  const res = await fetch(`${BASE_URL}/whitelisted-wallets/${walletId}/assets`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || err.message || 'Failed to add network address');
  }
  return res.json();
}

export async function deleteWhitelistedWallet(walletId) {
  const res = await fetch(`${BASE_URL}/whitelisted-wallets/${walletId}`, {
    method: 'DELETE',
    headers: getAuthHeaders(),
  });
  if (!res.ok) throw new Error('Failed to delete whitelisted wallet');
  return res.json();
}

export async function deleteWhitelistedWalletAsset(walletId, assetId, address) {
  const res = await fetch(`${BASE_URL}/whitelisted-wallets/${walletId}/assets/${assetId}/${address}`, {
    method: 'DELETE',
    headers: getAuthHeaders(),
  });
  if (!res.ok) throw new Error('Failed to remove whitelisted network address');
  return res.json();
}

/* =========================================================================
   PART 2: INSTITUTIONAL NFTS PORTFOLIO
   ========================================================================= */
export async function fetchNfts(params = {}) {
  const q = new URLSearchParams(params).toString();
  const res = await fetch(`${BASE_URL}/nfts${q ? `?${q}` : ''}`, { headers: getAuthHeaders() });
  if (!res.ok) throw new Error('Failed to fetch institutional NFTs');
  return res.json();
}

export async function fetchNftById(id) {
  const res = await fetch(`${BASE_URL}/nfts/${id}`, { headers: getAuthHeaders() });
  if (!res.ok) throw new Error('Failed to fetch NFT details');
  return res.json();
}

export async function transferNft(payload) {
  const res = await fetch(`${BASE_URL}/nfts/transfer`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || err.message || 'Failed to transfer NFT');
  }
  return res.json();
}

/* =========================================================================
   PART 2: MPC CLUSTER & PARTICIPANT TELEMETRY
   ========================================================================= */
export async function fetchMpcTelemetry() {
  const res = await fetch('/v1/mpc/cluster', { headers: getAuthHeaders() });
  if (!res.ok) throw new Error('Failed to fetch MPC cluster telemetry');
  return res.json();
}

export async function fetchMpcParticipants() {
  const res = await fetch('/v1/mpc/participants', { headers: getAuthHeaders() });
  if (!res.ok) throw new Error('Failed to fetch MPC participants');
  return res.json();
}

export async function fetchMpcKeys() {
  const res = await fetch('/v1/mpc/keys', { headers: getAuthHeaders() });
  if (!res.ok) throw new Error('Failed to fetch MPC keys');
  return res.json();
}

export async function retireMpcKey(keyId, reason = '') {
  const res = await fetch(`/v1/mpc/keys/${keyId}/retire`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({ reason }),
  });
  if (!res.ok) throw new Error('Failed to retire MPC key');
  return res.json();
}

export async function disableMpcKey(keyId) {
  const res = await fetch(`/v1/mpc/keys/${keyId}/disable`, {
    method: 'POST',
    headers: getAuthHeaders(),
  });
  if (!res.ok) throw new Error('Failed to disable MPC key');
  return res.json();
}

export async function fetchMpcOperations() {
  const res = await fetch('/v1/mpc/operations', { headers: getAuthHeaders() });
  if (!res.ok) throw new Error('Failed to fetch MPC operations history');
  return res.json();
}

/* =========================================================================
   PART 3: EVM NETWORKS, BALANCES, INDEXING & TRANSACTIONS
   ========================================================================= */
export async function fetchNetworks() {
  const res = await fetch('/v1/networks', { headers: getAuthHeaders() });
  if (!res.ok) throw new Error('Failed to fetch networks');
  return res.json();
}

export async function fetchNetworkDetails(networkId) {
  const res = await fetch(`/v1/networks/${networkId}`, { headers: getAuthHeaders() });
  if (!res.ok) throw new Error('Failed to fetch network details');
  return res.json();
}

export async function fetchNetworkHealth(networkId) {
  const res = await fetch(`/v1/networks/${networkId}/health`, { headers: getAuthHeaders() });
  if (!res.ok) throw new Error('Failed to fetch network health');
  return res.json();
}

export async function fetchDeposits(params = {}) {
  const q = new URLSearchParams(params).toString();
  const res = await fetch(`/v1/deposits${q ? `?${q}` : ''}`, { headers: getAuthHeaders() });
  if (!res.ok) throw new Error('Failed to fetch deposits');
  return res.json();
}

export async function fetchWalletDeposits(walletId) {
  const res = await fetch(`/v1/wallets/${walletId}/deposits`, { headers: getAuthHeaders() });
  if (!res.ok) throw new Error('Failed to fetch wallet deposits');
  return res.json();
}

export async function fetchWalletBalances(walletId) {
  const res = await fetch(`/v1/wallets/${walletId}/balances`, { headers: getAuthHeaders() });
  if (!res.ok) throw new Error('Failed to fetch wallet balances');
  return res.json();
}

export async function fetchIndexerNetworks() {
  const res = await fetch('/v1/indexer/networks', { headers: getAuthHeaders() });
  if (!res.ok) throw new Error('Failed to fetch indexer networks');
  return res.json();
}

export async function fetchIndexerCheckpoint(networkCode) {
  const res = await fetch(`/v1/indexer/${networkCode}/checkpoint`, { headers: getAuthHeaders() });
  if (!res.ok) throw new Error('Failed to fetch indexer checkpoint');
  return res.json();
}

export async function fetchIndexerReconciliation(networkCode) {
  const res = await fetch(`/v1/indexer/${networkCode}/reconciliation`, { headers: getAuthHeaders() });
  if (!res.ok) throw new Error('Failed to fetch indexer reconciliation report');
  return res.json();
}

export async function triggerIndexerRescan(networkCode, fromBlock) {
  const res = await fetch(`/v1/indexer/${networkCode}/rescan`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({ fromBlock }),
  });
  if (!res.ok) throw new Error('Failed to trigger indexer rescan');
  return res.json();
}

export async function fetchTransactionPreflight(intentId) {
  const res = await fetch(`/v1/transactions/${intentId}/preflight`, { headers: getAuthHeaders() });
  if (!res.ok) throw new Error('Failed to run transaction preflight');
  return res.json();
}

export async function fetchTransactionFeeQuote(intentId, txType = 2) {
  const res = await fetch(`/v1/transactions/${intentId}/fee-quote?txType=${txType}`, { headers: getAuthHeaders() });
  if (!res.ok) throw new Error('Failed to fetch transaction fee quote');
  return res.json();
}

/* =========================================================================
   PART 4: POLICY, APPROVALS, ALLOWLIST, EMERGENCY & WEBHOOKS
   ========================================================================= */

export async function fetchTapActive() {
  const res = await fetch('/v1/tap/active', { headers: getAuthHeaders() });
  if (!res.ok) throw new Error('Failed to fetch active policy');
  return res.json();
}

export async function fetchTapHistory() {
  const res = await fetch('/v1/tap/history', { headers: getAuthHeaders() });
  if (!res.ok) throw new Error('Failed to fetch policy history');
  return res.json();
}

export async function publishTapRules(rules) {
  const res = await fetch('/v1/tap/rules', {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({ rules }),
  });
  if (!res.ok) throw new Error('Failed to publish policy rules');
  return res.json();
}

export async function rollbackTapVersion(targetVersionNumber) {
  const res = await fetch('/v1/tap/rollback', {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({ targetVersionNumber }),
  });
  if (!res.ok) throw new Error('Failed to rollback policy');
  return res.json();
}

export async function fetchWhitelistedAddresses(params = {}) {
  const q = new URLSearchParams(params).toString();
  const res = await fetch(`/v1/whitelist_addresses${q ? `?${q}` : ''}`, { headers: getAuthHeaders() });
  if (!res.ok) throw new Error('Failed to fetch whitelisted addresses');
  return res.json();
}

export async function createWhitelistedAddress(payload) {
  const res = await fetch('/v1/whitelist_addresses', {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || err.error || 'Failed to add allowlist address');
  }
  return res.json();
}

export async function approveWhitelistedAddress(id) {
  const res = await fetch(`/v1/whitelist_addresses/${id}/approve`, {
    method: 'POST',
    headers: getAuthHeaders(),
  });
  if (!res.ok) throw new Error('Failed to approve address');
  return res.json();
}

export async function revokeWhitelistedAddress(id) {
  const res = await fetch(`/v1/whitelist_addresses/${id}`, {
    method: 'DELETE',
    headers: getAuthHeaders(),
  });
  if (!res.ok) throw new Error('Failed to revoke address');
  return res.json();
}

export async function fetchPendingApprovals() {
  const res = await fetch('/v1/approvals/pending', { headers: getAuthHeaders() });
  if (!res.ok) throw new Error('Failed to fetch pending approvals');
  return res.json();
}

export async function submitApprovalDecision(id, decision, comment = '') {
  const res = await fetch(`/v1/approvals/${id}/decision`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({ decision, comment }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || 'Failed to submit approval decision');
  }
  return res.json();
}

export async function cancelApprovalRequest(id) {
  const res = await fetch(`/v1/approvals/${id}/cancel`, {
    method: 'POST',
    headers: getAuthHeaders(),
  });
  if (!res.ok) throw new Error('Failed to cancel approval request');
  return res.json();
}

export async function fetchEmergencyStatus() {
  const res = await fetch('/v1/emergency/status', { headers: getAuthHeaders() });
  if (!res.ok) throw new Error('Failed to fetch emergency status');
  return res.json();
}

export async function activateEmergencyPause(payload) {
  const res = await fetch('/v1/emergency/pause', {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('Failed to activate emergency pause');
  return res.json();
}

export async function deactivateEmergencyPause(payload) {
  const res = await fetch('/v1/emergency/unpause', {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('Failed to deactivate emergency pause');
  return res.json();
}

export async function fetchCompatibilityMatrix() {
  const res = await fetch('/v1/compatibility/matrix', { headers: getAuthHeaders() });
  if (!res.ok) throw new Error('Failed to fetch compatibility matrix');
  return res.json();
}

/* =========================================================================
   PART 5: MULTI-CHAIN & MPC CAPABILITY VERIFICATION GATE
   ========================================================================= */
export async function fetchMultiChainWallet(walletId) {
  const res = await fetch(`/v1/wallets/${walletId}/multichain`, { headers: getAuthHeaders() });
  if (!res.ok) throw new Error(`Failed to fetch multi-chain wallet topology: ${walletId}`);
  return res.json();
}

export async function associateWalletKey(walletId, payload) {
  const res = await fetch(`/v1/wallets/${walletId}/key-associations`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('Failed to associate key with wallet');
  return res.json();
}

export async function deriveWalletAddress(walletId, payload) {
  const res = await fetch(`/v1/wallets/${walletId}/derive-address`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('Failed to derive multi-chain address');
  return res.json();
}

export async function fetchWalletUtxos(walletId, networkId = 'bitcoin-testnet') {
  const res = await fetch(`/v1/wallets/${walletId}/utxos?networkId=${networkId}`, { headers: getAuthHeaders() });
  if (!res.ok) throw new Error('Failed to fetch Bitcoin UTXOs');
  return res.json();
}

export async function fetchMpcCapabilities() {
  const res = await fetch('/v1/mpc/capabilities', { headers: getAuthHeaders() });
  if (!res.ok) throw new Error('Failed to fetch MPC capability matrix');
  return res.json();
}

export async function fetchMpcCapabilityReport() {
  const res = await fetch('/v1/mpc/capabilities/report', { headers: getAuthHeaders() });
  if (!res.ok) throw new Error('Failed to fetch MPC capability report');
  return res.json();
}

/* =========================================================================
   DEVELOPER PLATFORM & EXPERIENCE
   ========================================================================= */
export async function fetchDeveloperScopes() {
  const res = await fetch('/v1/developer/scopes', { headers: getAuthHeaders() });
  if (!res.ok) throw new Error('Failed to fetch developer scopes');
  return res.json();
}

export async function fetchDeveloperApplications() {
  const res = await fetch('/v1/developer/applications', { headers: getAuthHeaders() });
  if (!res.ok) throw new Error('Failed to fetch developer applications');
  return res.json();
}

export async function fetchDeveloperApplicationDetails(appId) {
  const res = await fetch(`/v1/developer/applications/${appId}`, { headers: getAuthHeaders() });
  if (!res.ok) throw new Error(`Failed to fetch developer application: ${appId}`);
  return res.json();
}

export async function createDeveloperApplication(payload) {
  const res = await fetch('/v1/developer/applications', {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || 'Failed to create developer application');
  }
  return res.json();
}

export async function createDeveloperApiKey(appId, payload) {
  const res = await fetch(`/v1/developer/applications/${appId}/keys`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || 'Failed to generate developer API key');
  }
  return res.json();
}

export async function revokeDeveloperApiKey(appId, keyId) {
  const res = await fetch(`/v1/developer/applications/${appId}/keys/${keyId}`, {
    method: 'DELETE',
    headers: getAuthHeaders(),
  });
  if (!res.ok) throw new Error('Failed to revoke API key');
  return res.json();
}

export async function fetchDeveloperApplicationMetrics(appId) {
  const res = await fetch(`/v1/developer/applications/${appId}/metrics`, { headers: getAuthHeaders() });
  if (!res.ok) throw new Error('Failed to fetch developer metrics');
  return res.json();
}

export async function simulateWebhookDispatch(payload) {
  const res = await fetch('/v1/developer/webhooks/test-dispatch', {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || 'Failed to simulate webhook dispatch');
  }
  return res.json();
}

export async function fetchWebhooks() {
  const res = await fetch('/v1/webhooks', { headers: getAuthHeaders() });
  if (!res.ok) throw new Error('Failed to fetch webhooks');
  return res.json();
}

export async function createWebhook(payload) {
  const res = await fetch('/v1/webhooks', {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('Failed to register webhook');
  return res.json();
}

export async function deleteWebhook(webhookId) {
  const res = await fetch(`/v1/webhooks/${webhookId}`, {
    method: 'DELETE',
    headers: getAuthHeaders(),
  });
  if (!res.ok) throw new Error('Failed to delete webhook');
  return res.json();
}

export async function fetchDeveloperOverview() {
  const res = await fetch(`${BASE_URL}/developer/overview`, { headers: getAuthHeaders() });
  if (!res.ok) throw new Error('Failed to fetch developer overview');
  return res.json();
}

export async function fetchIpAllowlist() {
  const res = await fetch(`${BASE_URL}/developer/ip-allowlist`, { headers: getAuthHeaders() });
  if (!res.ok) throw new Error('Failed to fetch IP allowlist');
  return res.json();
}

export async function createIpAllowlist(payload) {
  const res = await fetch(`${BASE_URL}/developer/ip-allowlist`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || 'Failed to add IP allowlist entry');
  }
  return res.json();
}

export async function deleteIpAllowlist(id) {
  const res = await fetch(`${BASE_URL}/developer/ip-allowlist/${id}`, {
    method: 'DELETE',
    headers: getAuthHeaders(),
  });
  if (!res.ok) throw new Error('Failed to delete IP allowlist entry');
  return res.json();
}

