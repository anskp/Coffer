import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const registered = JSON.parse(fs.readFileSync(path.join(__dirname, '../registered_routes.json'), 'utf8'));

// Normalize registered paths
const regMap = new Map();
for (const r of registered) {
  let p = r.path.replace(/^\/v1/, '');
  if (!p.startsWith('/')) p = '/' + p;
  // normalize params: :id -> {id}, :vaultId -> {vaultAccountId}, etc.
  const genericP = p
    .replace(/:vaultAccountId|:vaultId|:id/g, '{id}')
    .replace(/:assetId/g, '{assetId}')
    .replace(/:addressId/g, '{addressId}')
    .replace(/:txId/g, '{txId}')
    .replace(/:walletId/g, '{walletId}')
    .replace(/:groupId/g, '{groupId}')
    .replace(/:ticketId/g, '{ticketId}')
    .replace(/:termId/g, '{termId}')
    .replace(/:connectionId/g, '{connectionId}')
    .replace(/:networkId/g, '{networkId}')
    .replace(/:payoutId/g, '{payoutId}')
    .replace(/:exchangeAccountId/g, '{exchangeAccountId}')
    .replace(/:accountId/g, '{accountId}')
    .replace(/:cosignerId/g, '{cosignerId}')
    .replace(/:apiKeyId/g, '{apiKeyId}');

  const key = `${r.method} ${genericP}`;
  regMap.set(key, r);
  regMap.set(`${r.method} ${p}`, r);
}

// Fireblocks Non-Smart-Contract Catalog
const catalog = [
  // 2. Vault Accounts
  { cat: "2. Vault Accounts", method: "POST", path: "/vault/accounts", op: "Create a new vault account" },
  { cat: "2. Vault Accounts", method: "GET", path: "/vault/accounts_paged", op: "Get vault accounts (paginated)" },
  { cat: "2. Vault Accounts", method: "GET", path: "/vault/accounts/{vaultAccountId}", op: "Get a vault account by ID" },
  { cat: "2. Vault Accounts", method: "PUT", path: "/vault/accounts/{vaultAccountId}", op: "Rename a vault account" },
  { cat: "2. Vault Accounts", method: "POST", path: "/vault/accounts/{vaultAccountId}/hide", op: "Hide a vault account in the console" },
  { cat: "2. Vault Accounts", method: "POST", path: "/vault/accounts/{vaultAccountId}/unhide", op: "Unhide a vault account in the console" },

  // 3. Vault Wallets
  { cat: "3. Vault Wallets", method: "GET", path: "/vault/asset_wallets", op: "List vault asset wallets" },
  { cat: "3. Vault Wallets", method: "POST", path: "/vault/accounts/{vaultAccountId}/{assetId}/activate", op: "Activate a vault asset" },
  { cat: "3. Vault Wallets", method: "POST", path: "/vault/accounts/{vaultAccountId}/{assetId}", op: "Create/manage an asset wallet in a vault" },
  { cat: "3. Vault Wallets", method: "GET", path: "/vault/accounts/{vaultAccountId}/{assetId}/addresses", op: "Get addresses for a vault asset" },
  { cat: "3. Vault Wallets", method: "GET", path: "/vault/accounts/{vaultAccountId}/{assetId}/addresses_paginated", op: "Get paginated addresses" },
  { cat: "3. Vault Wallets", method: "PUT", path: "/vault/accounts/{vaultAccountId}/{assetId}/addresses/{addressId}", op: "Update an address" },
  { cat: "3. Vault Wallets", method: "GET", path: "/vault/public_key_info", op: "Get vault public-key information" },
  { cat: "3. Vault Wallets", method: "GET", path: "/vault/accounts/{vaultAccountId}/{assetId}/{change}/{addressIndex}/public_key_info", op: "Get public-key information for an address" },

  // 4. Balances
  { cat: "4. Balances", method: "GET", path: "/vault/accounts/{vaultAccountId}/{assetId}", op: "Get vault asset balance" },
  { cat: "4. Balances", method: "POST", path: "/vault/accounts/{vaultAccountId}/{assetId}/balance", op: "Request/refresh asset balance" },
  { cat: "4. Balances", method: "GET", path: "/vault/accounts/{vaultAccountId}/{assetId}/unspent_inputs", op: "Get unspent inputs / UTXOs" },
  { cat: "4. Balances", method: "GET", path: "/vault/assets", op: "Get vault asset balances" },
  { cat: "4. Balances", method: "GET", path: "/vault/assets/{assetId}", op: "Get aggregate vault balance for an asset" },

  // 5. Transactions Management
  { cat: "5. Transactions Management", method: "GET", path: "/vault/accounts/{vaultAccountId}/{assetId}/max_spendable_amount", op: "Get maximum spendable amount" },
  { cat: "5. Transactions Management", method: "GET", path: "/transactions", op: "List transactions" },
  { cat: "5. Transactions Management", method: "POST", path: "/transactions", op: "Create a transaction" },
  { cat: "5. Transactions Management", method: "GET", path: "/transactions/{txId}", op: "Get a transaction by ID" },
  { cat: "5. Transactions Management", method: "GET", path: "/transactions/external_tx_id/{externalTxId}", op: "Get a transaction by external transaction ID" },
  { cat: "5. Transactions Management", method: "POST", path: "/transactions/{txId}/set_confirmation_threshold", op: "Set transaction confirmation threshold" },
  { cat: "5. Transactions Management", method: "POST", path: "/transactions/{txId}/drop", op: "Drop a transaction" },
  { cat: "5. Transactions Management", method: "POST", path: "/transactions/{txId}/cancel", op: "Cancel a transaction" },
  { cat: "5. Transactions Management", method: "GET", path: "/transactions/validate_address/{assetId}/{address}", op: "Validate a destination address" },
  { cat: "5. Transactions Management", method: "POST", path: "/transactions/rescan", op: "Rescan a transaction" },
  { cat: "5. Transactions Management", method: "POST", path: "/txHash/{txHash}/set_confirmation_threshold", op: "Set confirmation threshold by transaction hash" },
  { cat: "5. Transactions Management", method: "POST", path: "/transactions/{txId}/freeze", op: "Freeze a transaction" },
  { cat: "5. Transactions Management", method: "POST", path: "/transactions/{txId}/unfreeze", op: "Unfreeze a transaction" },

  // 6. Fee Management
  { cat: "6. Fee Management", method: "POST", path: "/transactions/estimate_fee", op: "Estimate a transaction fee" },
  { cat: "6. Fee Management", method: "GET", path: "/estimate_network_fee", op: "Get network fee estimate" },

  // 7. Gas Station
  { cat: "7. Gas Station", method: "POST", path: "/vault/accounts/{vaultAccountId}/set_auto_fuel", op: "Set Vault Account auto-fuel" },
  { cat: "7. Gas Station", method: "GET", path: "/gas_station", op: "Get Gas Station information" },
  { cat: "7. Gas Station", method: "GET", path: "/gas_station/{assetId}", op: "Get Gas Station information for an asset" },
  { cat: "7. Gas Station", method: "PUT", path: "/gas_station/configuration", op: "Update Gas Station configuration" },
  { cat: "7. Gas Station", method: "PUT", path: "/gas_station/configuration/{assetId}", op: "Update Gas Station configuration for an asset" },

  // 8. External Wallets
  { cat: "8. External Wallets", method: "GET", path: "/external_wallets", op: "List external wallets" },
  { cat: "8. External Wallets", method: "POST", path: "/external_wallets", op: "Create an external wallet" },
  { cat: "8. External Wallets", method: "GET", path: "/external_wallets/{walletId}", op: "Get an external wallet" },
  { cat: "8. External Wallets", method: "DELETE", path: "/external_wallets/{walletId}", op: "Delete an external wallet" },
  { cat: "8. External Wallets", method: "POST", path: "/external_wallets/{walletId}/set_customer_ref_id", op: "Set external wallet customer reference ID" },
  { cat: "8. External Wallets", method: "GET", path: "/external_wallets/{walletId}/{assetId}", op: "Get an external wallet asset" },
  { cat: "8. External Wallets", method: "POST", path: "/external_wallets/{walletId}/{assetId}", op: "Add an asset/address to an external wallet" },
  { cat: "8. External Wallets", method: "DELETE", path: "/external_wallets/{walletId}/{assetId}", op: "Delete an external wallet asset" },

  // 9. Internal Wallets
  { cat: "9. Internal Wallets", method: "GET", path: "/internal_wallets", op: "List internal wallets" },
  { cat: "9. Internal Wallets", method: "POST", path: "/internal_wallets", op: "Create an internal wallet" },
  { cat: "9. Internal Wallets", method: "GET", path: "/internal_wallets/{walletId}", op: "Get an internal wallet" },
  { cat: "9. Internal Wallets", method: "DELETE", path: "/internal_wallets/{walletId}", op: "Delete an internal wallet" },
  { cat: "9. Internal Wallets", method: "POST", path: "/internal_wallets/{walletId}/set_customer_ref_id", op: "Set internal wallet customer reference ID" },
  { cat: "9. Internal Wallets", method: "GET", path: "/internal_wallets/{walletId}/{assetId}", op: "Get an internal wallet asset" },
  { cat: "9. Internal Wallets", method: "POST", path: "/internal_wallets/{walletId}/{assetId}", op: "Add an asset/address to an internal wallet" },
  { cat: "9. Internal Wallets", method: "DELETE", path: "/internal_wallets/{walletId}/{assetId}", op: "Delete an internal wallet asset" },

  // 11. Users Management
  { cat: "11. Users Management", method: "GET", path: "/management/user_groups", op: "List user groups" },
  { cat: "11. Users Management", method: "POST", path: "/management/user_groups", op: "Create a user group" },
  { cat: "11. Users Management", method: "GET", path: "/management/user_groups/{groupId}", op: "Get a user group" },
  { cat: "11. Users Management", method: "PUT", path: "/management/user_groups/{groupId}", op: "Update a user group" },
  { cat: "11. Users Management", method: "DELETE", path: "/management/user_groups/{groupId}", op: "Delete a user group" },
  { cat: "11. Users Management", method: "GET", path: "/users", op: "List users" },
  { cat: "11. Users Management", method: "GET", path: "/management/users", op: "List management users" },
  { cat: "11. Users Management", method: "POST", path: "/management/users", op: "Create a management user" },
  { cat: "11. Users Management", method: "POST", path: "/management/users/{id}/reset_device", op: "Reset a user device" },

  // 12. API Keys Management
  { cat: "12. API Keys Management", method: "GET", path: "/management/api_users", op: "List API users" },
  { cat: "12. API Keys Management", method: "POST", path: "/management/api_users", op: "Create an API user" },
  { cat: "12. API Keys Management", method: "GET", path: "/management/api_users/{userId}/whitelist_ip_addresses", op: "Get API user IP allowlist" },

  // 13. Workspace Settings
  { cat: "13. Workspace Settings", method: "GET", path: "/management/ota", op: "Get One-Time Address configuration" },
  { cat: "13. Workspace Settings", method: "GET", path: "/management/workspace_status", op: "Get workspace status" },

  // 14. Transaction Authorization Policy (Beta)
  { cat: "14. TAP", method: "GET", path: "/tap/active_policy", op: "Get active policy" },
  { cat: "14. TAP", method: "GET", path: "/tap/draft", op: "Get draft policy" },
  { cat: "14. TAP", method: "PUT", path: "/tap/draft", op: "Update draft policy" },
  { cat: "14. TAP", method: "POST", path: "/tap/draft", op: "Create/publish draft policy" },
  { cat: "14. TAP", method: "POST", path: "/tap/publish", op: "Publish transaction authorization policy" },

  // 15. AML Policy
  { cat: "15. AML Policy", method: "POST", path: "/vault/accounts/{vaultAccountId}/set_customer_ref_id", op: "Set vault customer reference ID for AML integrations" },
  { cat: "15. AML Policy", method: "POST", path: "/vault/accounts/{vaultAccountId}/{assetId}/addresses/{addressId}/set_customer_ref_id", op: "Set address customer reference ID for AML integrations" },
  { cat: "15. AML Policy", method: "GET", path: "/screening/aml/policy_configuration", op: "Get AML policy configuration" },
  { cat: "15. AML Policy", method: "PUT", path: "/screening/aml/policy_configuration", op: "Update AML policy configuration" },
  { cat: "15. AML Policy", method: "GET", path: "/screening/aml/screening_policy", op: "Get AML screening policy" },
  { cat: "15. AML Policy", method: "GET", path: "/screening/aml/post_screening_policy", op: "Get AML post-screening policy" },
  { cat: "15. AML Policy", method: "PUT", path: "/screening/configurations", op: "Update screening configuration" },

  // 16. Travel Rule
  { cat: "16. Travel Rule", method: "POST", path: "/screening/travel_rule/transaction/validate", op: "Validate a Travel Rule transaction" },
  { cat: "16. Travel Rule", method: "POST", path: "/screening/travel_rule/transaction/validate/full", op: "Validate Travel Rule transaction with full validation" },
  { cat: "16. Travel Rule", method: "GET", path: "/screening/travel_rule/vasp/{did}", op: "Get VASP by DID" },
  { cat: "16. Travel Rule", method: "GET", path: "/screening/travel_rule/vasp", op: "List VASPs" },
  { cat: "16. Travel Rule", method: "PUT", path: "/screening/travel_rule/vasp/update", op: "Update VASP" },
  { cat: "16. Travel Rule", method: "GET", path: "/screening/travel_rule/post_screening_policy", op: "Get Travel Rule post-screening policy" },
  { cat: "16. Travel Rule", method: "GET", path: "/screening/travel_rule/screening_policy", op: "Get Travel Rule screening policy" },
  { cat: "16. Travel Rule", method: "GET", path: "/screening/travel_rule/policy_configuration", op: "Get Travel Rule policy configuration" },
  { cat: "16. Travel Rule", method: "PUT", path: "/screening/travel_rule/policy_configuration", op: "Update Travel Rule policy configuration" },
  { cat: "16. Travel Rule", method: "GET", path: "/screening/travel_rule/vault/{vaultAccountId}/vasp", op: "Get VASP assigned to a vault" },
  { cat: "16. Travel Rule", method: "POST", path: "/screening/travel_rule/vault/{vaultAccountId}/vasp", op: "Assign VASP to a vault" },

  // 17. Audit Log
  { cat: "17. Audit Log", method: "GET", path: "/audits", op: "Get audit records" },
  { cat: "17. Audit Log", method: "GET", path: "/management/audit_logs", op: "Get management audit logs" },

  // 18. Network Connections
  { cat: "18. Network Connections", method: "GET", path: "/network_connections", op: "List network connections" },
  { cat: "18. Network Connections", method: "POST", path: "/network_connections", op: "Create a network connection" },
  { cat: "18. Network Connections", method: "PATCH", path: "/network_connections/{connectionId}/set_routing_policy", op: "Set routing policy" },
  { cat: "18. Network Connections", method: "GET", path: "/network_connections/{connectionId}/is_third_party_routing/{assetType}", op: "Check third-party routing for an asset type" },
  { cat: "18. Network Connections", method: "GET", path: "/network_connections/{connectionId}", op: "Get a network connection" },
  { cat: "18. Network Connections", method: "DELETE", path: "/network_connections/{connectionId}", op: "Delete a network connection" },

  // 19. Network IDs
  { cat: "19. Network IDs", method: "GET", path: "/network_ids", op: "List Network IDs" },
  { cat: "19. Network IDs", method: "POST", path: "/network_ids", op: "Create a Network ID" },
  { cat: "19. Network IDs", method: "GET", path: "/network_ids/routing_policy_asset_groups", op: "Get routing-policy asset groups" },
  { cat: "19. Network IDs", method: "GET", path: "/network_ids/{networkId}", op: "Get a Network ID" },
  { cat: "19. Network IDs", method: "DELETE", path: "/network_ids/{networkId}", op: "Delete a Network ID" },
  { cat: "19. Network IDs", method: "PATCH", path: "/network_ids/{networkId}/set_routing_policy", op: "Set Network ID routing policy" },
  { cat: "19. Network IDs", method: "PATCH", path: "/network_ids/{networkId}/set_discoverability", op: "Set discoverability" },
  { cat: "19. Network IDs", method: "PATCH", path: "/network_ids/{networkId}/set_name", op: "Set Network ID name" },

  // 20. Smart Transfers
  { cat: "20. Smart Transfers", method: "POST", path: "/smart-transfers", op: "Create a Smart Transfer" },
  { cat: "20. Smart Transfers", method: "GET", path: "/smart-transfers", op: "List/search Smart Transfers" },
  { cat: "20. Smart Transfers", method: "GET", path: "/smart-transfers/{ticketId}", op: "Get a Smart Transfer" },
  { cat: "20. Smart Transfers", method: "PUT", path: "/smart-transfers/{ticketId}/expires-in", op: "Set Smart Transfer expiration" },
  { cat: "20. Smart Transfers", method: "PUT", path: "/smart-transfers/{ticketId}/external-id", op: "Set Smart Transfer external ID" },
  { cat: "20. Smart Transfers", method: "PUT", path: "/smart-transfers/{ticketId}/submit", op: "Submit a Smart Transfer" },
  { cat: "20. Smart Transfers", method: "PUT", path: "/smart-transfers/{ticketId}/fulfill", op: "Fulfill a Smart Transfer" },
  { cat: "20. Smart Transfers", method: "PUT", path: "/smart-transfers/{ticketId}/cancel", op: "Cancel a Smart Transfer" },
  { cat: "20. Smart Transfers", method: "POST", path: "/smart-transfers/{ticketId}/terms", op: "Create a Smart Transfer term" },
  { cat: "20. Smart Transfers", method: "GET", path: "/smart-transfers/{ticketId}/terms/{termId}", op: "Get a Smart Transfer term" },
  { cat: "20. Smart Transfers", method: "PUT", path: "/smart-transfers/{ticketId}/terms/{termId}", op: "Update a Smart Transfer term" },
  { cat: "20. Smart Transfers", method: "DELETE", path: "/smart-transfers/{ticketId}/terms/{termId}", op: "Delete a Smart Transfer term" },
  { cat: "20. Smart Transfers", method: "PUT", path: "/smart-transfers/{ticketId}/terms/{termId}/fund", op: "Fund a Smart Transfer term" },
  { cat: "20. Smart Transfers", method: "PUT", path: "/smart-transfers/{ticketId}/terms/{termId}/manually-fund", op: "Manually fund a Smart Transfer term" },
  { cat: "20. Smart Transfers", method: "POST", path: "/smart-transfers/settings/user-groups", op: "Create/update Smart Transfer user-group settings" },
  { cat: "20. Smart Transfers", method: "GET", path: "/smart-transfers/settings/user-groups", op: "Get Smart Transfer user-group settings" },

  // 26. Supported Assets
  { cat: "26. Supported Assets", method: "GET", path: "/supported_assets", op: "Get supported assets" },
  { cat: "26. Supported Assets", method: "POST", path: "/assets", op: "Register a new asset" },

  // 27. Payouts
  { cat: "27. Payouts", method: "POST", path: "/payments/payout", op: "Create a payout" },
  { cat: "27. Payouts", method: "POST", path: "/payments/payout/{payoutId}/actions/execute", op: "Execute a payout" },
  { cat: "27. Payouts", method: "GET", path: "/payments/payout/{payoutId}", op: "Get payout" },

  // 28. Exchange Accounts
  { cat: "28. Exchange Accounts", method: "GET", path: "/exchange_accounts/paged", op: "List exchange accounts (paginated)" },
  { cat: "28. Exchange Accounts", method: "GET", path: "/exchange_accounts/{exchangeAccountId}", op: "Get exchange account" },
  { cat: "28. Exchange Accounts", method: "POST", path: "/exchange_accounts/{exchangeAccountId}/internal_transfer", op: "Transfer within an exchange account" },
  { cat: "28. Exchange Accounts", method: "POST", path: "/exchange_accounts/{exchangeAccountId}/convert", op: "Convert an exchange asset" },
  { cat: "28. Exchange Accounts", method: "GET", path: "/exchange_accounts/{exchangeAccountId}/{assetId}", op: "Get exchange account asset" },

  // 29. FIAT Accounts
  { cat: "29. FIAT Accounts", method: "GET", path: "/fiat_accounts", op: "List fiat accounts" },
  { cat: "29. FIAT Accounts", method: "GET", path: "/fiat_accounts/{accountId}", op: "Get FIAT account" },
  { cat: "29. FIAT Accounts", method: "POST", path: "/fiat_accounts/{accountId}/redeem_to_linked_dda", op: "Redeem to linked DDA" },
  { cat: "29. FIAT Accounts", method: "POST", path: "/fiat_accounts/{accountId}/deposit_from_linked_dda", op: "Deposit from linked DDA" },

  // 30. Off Exchange
  { cat: "30. Off Exchange", method: "POST", path: "/off_exchange/add", op: "Add an off-exchange relationship" },
  { cat: "30. Off Exchange", method: "POST", path: "/off_exchange/remove", op: "Remove an off-exchange relationship" },
  { cat: "30. Off Exchange", method: "POST", path: "/off_exchange/settlements/trader", op: "Create/manage trader settlement" },
  { cat: "30. Off Exchange", method: "GET", path: "/off_exchange/settlements/transactions", op: "Get off-exchange settlement transactions" },
  { cat: "30. Off Exchange", method: "GET", path: "/off_exchange/collateral_accounts/{mainExchangeAccountId}", op: "Get collateral accounts" },

  // 31. Staking
  { cat: "31. Staking", method: "GET", path: "/staking/chains", op: "List staking chains" },
  { cat: "31. Staking", method: "GET", path: "/staking/chains/{chainDescriptor}/chainInfo", op: "Get staking chain information" },
  { cat: "31. Staking", method: "POST", path: "/staking/chains/{chainDescriptor}/{actionId}", op: "Execute staking chain action" },
  { cat: "31. Staking", method: "GET", path: "/staking/positions", op: "List staking positions" },
  { cat: "31. Staking", method: "GET", path: "/staking/positions/summary", op: "Get staking position summary" },
  { cat: "31. Staking", method: "GET", path: "/staking/positions/summary/vaults", op: "Get staking position summary by vaults" },
  { cat: "31. Staking", method: "GET", path: "/staking/positions/{id}", op: "Get staking position" },
  { cat: "31. Staking", method: "GET", path: "/staking/providers", op: "List staking providers" },
  { cat: "31. Staking", method: "POST", path: "/staking/providers/{providerId}/approveTermsOfService", op: "Approve provider terms of service" },

  // 32. Dapp Connections
  { cat: "32. Dapp Connections", method: "GET", path: "/connections", op: "List dapp connections" },
  { cat: "32. Dapp Connections", method: "POST", path: "/connections/wc", op: "Create a WalletConnect dapp connection" },
  { cat: "32. Dapp Connections", method: "DELETE", path: "/connections/wc/{id}", op: "Delete a WalletConnect dapp connection" },

  // 33. Webhooks
  { cat: "33. Webhooks", method: "POST", path: "/webhooks/resend", op: "Resend webhooks" },
  { cat: "33. Webhooks", method: "POST", path: "/webhooks/resend/{txId}", op: "Resend transaction webhooks" },

  // 34. Cosigners (Beta)
  { cat: "34. Cosigners", method: "GET", path: "/cosigners", op: "List cosigners" },
  { cat: "34. Cosigners", method: "GET", path: "/cosigners/{cosignerId}", op: "Get a cosigner" },
  { cat: "34. Cosigners", method: "PATCH", path: "/cosigners/{cosignerId}", op: "Update a cosigner" },
  { cat: "34. Cosigners", method: "GET", path: "/cosigners/{cosignerId}/api_keys", op: "List cosigner API keys" },
  { cat: "34. Cosigners", method: "GET", path: "/cosigners/{cosignerId}/api_keys/{apiKeyId}", op: "Get a cosigner API key" },
];

console.log('Total non-smart-contract endpoints in catalog:', catalog.length);

const results = [];
for (const item of catalog) {
  const genericP = item.path
    .replace(/\{vaultAccountId\}|\{walletId\}|\{groupId\}|\{ticketId\}|\{termId\}|\{connectionId\}|\{networkId\}|\{payoutId\}|\{exchangeAccountId\}|\{accountId\}|\{cosignerId\}|\{apiKeyId\}|\{did\}|\{chainDescriptor\}|\{actionId\}|\{providerId\}|\{id\}/g, '{id}')
    .replace(/\{externalTxId\}|\{txHash\}/g, '{id}')
    .replace(/\{change\}\/\{addressIndex\}/g, '{change}/{addressIndex}');

  const key1 = `${item.method} ${item.path}`;
  const key2 = `${item.method} ${genericP}`;
  
  // Also check alternative coffer naming
  let match = regMap.get(key1) || regMap.get(key2);
  
  // Specific checks for aliases
  if (!match) {
    for (const [k, v] of regMap.entries()) {
      if (k.startsWith(item.method)) {
        const cleanK = k.split(' ')[1];
        if (cleanK.includes(item.path.replace(/\{[^}]+\}/g, '')) && cleanK.length > 2) {
          match = v;
          break;
        }
      }
    }
  }

  results.push({
    category: item.cat,
    method: item.method,
    path: item.path,
    operation: item.op,
    status: match ? "IMPLEMENTED" : "MISSING",
    cofferMatch: match ? `${match.method} ${match.path} (${match.file})` : null
  });
}

fs.writeFileSync(path.join(__dirname, '../catalog_audit_results.json'), JSON.stringify(results, null, 2));

const implemented = results.filter(r => r.status === 'IMPLEMENTED');
const missing = results.filter(r => r.status === 'MISSING');
console.log('Implemented count:', implemented.length);
console.log('Missing count:', missing.length);

// Breakdown by category
const catStats = {};
for (const r of results) {
  if (!catStats[r.category]) catStats[r.category] = { total: 0, implemented: 0, missing: 0 };
  catStats[r.category].total++;
  if (r.status === 'IMPLEMENTED') catStats[r.category].implemented++;
  else catStats[r.category].missing++;
}
console.log('Category breakdown:', JSON.stringify(catStats, null, 2));

