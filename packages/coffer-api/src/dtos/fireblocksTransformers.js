/**
 * @file fireblocksTransformers.js
 * @description Bidirectional DTO transformers between COFFER canonical models and Fireblocks API JSON envelopes.
 */

/**
 * Maps COFFER internal transaction status to Fireblocks status enum.
 * @param {string} canonicalStatus
 * @returns {string} Fireblocks status
 */
export function mapToFireblocksTxStatus(canonicalStatus) {
  const map = {
    CREATED: 'SUBMITTED',
    PENDING_APPROVAL: 'PENDING_AUTHORIZATION',
    QUEUED: 'QUEUED',
    SIGNING: 'PENDING_SIGNATURE',
    SIGNED: 'BROADCASTING',
    BROADCASTING: 'BROADCASTING',
    SUBMITTED: 'CONFIRMING',
    CONFIRMING: 'CONFIRMING',
    COMPLETED: 'COMPLETED',
    REJECTED: 'REJECTED',
    FAILED: 'FAILED',
    CANCELLED: 'CANCELLED',
    BLOCKED: 'BLOCKED',
  };
  return map[canonicalStatus] || 'SUBMITTED';
}

/**
 * Transforms a COFFER VaultAccount entity into Fireblocks VaultAccountResponse.
 * @param {object} vault
 * @returns {object} Fireblocks VaultAccount JSON
 */
export function transformVaultAccount(vault) {
  if (!vault) return null;

  const assets = (vault.wallets || []).map((wallet) => {
    const total = wallet.balances ? wallet.balances.total : '0';
    const available = wallet.balances ? wallet.balances.available : '0';
    const pending = wallet.balances ? wallet.balances.pending : '0';
    const locked = wallet.balances ? wallet.balances.locked : '0';

    return {
      id: wallet.assetId,
      total: total,
      balance: total,
      available: available,
      pending: pending,
      frozen: locked,
      lockedAmount: locked,
      blockHeight: wallet.balances ? String(wallet.balances.lastBlockNum) : '0',
    };
  });

  return {
    id: vault.id,
    name: vault.name,
    hiddenOnUI: vault.hidden,
    customerRefId: vault.customerRefId || null,
    autoFuel: vault.autoFuel,
    assets: assets,
  };
}

/**
 * Transforms a COFFER TransactionIntent into Fireblocks TransactionResponse.
 * @param {object} intent
 * @returns {object} Fireblocks Transaction JSON
 */
export function transformTransaction(intent) {
  if (!intent) return null;

  return {
    id: intent.id,
    externalTxId: intent.externalTxId || null,
    status: mapToFireblocksTxStatus(intent.status),
    subStatus: intent.status,
    txHash: intent.txHash || '',
    assetId: intent.assetId,
    source: {
      type: 'VAULT_ACCOUNT',
      id: intent.vaultAccountId,
      name: intent.vaultAccount ? intent.vaultAccount.name : undefined,
    },
    destination: {
      type: 'ONE_TIME_ADDRESS',
      address: intent.destinationAddress,
    },
    amount: intent.amount,
    fee: intent.feeLimit || '0',
    networkFee: intent.feeLimit || '0',
    createdAt: intent.createdAt ? new Date(intent.createdAt).getTime() : Date.now(),
    lastUpdated: intent.updatedAt ? new Date(intent.updatedAt).getTime() : Date.now(),
    numOfConfirmations: intent.confirmations || 0,
    blockInfo: {
      blockHeight: intent.blockNumber ? String(intent.blockNumber) : undefined,
      blockHash: undefined,
    },
    signedBy: [],
    rejectedBy: [],
  };
}

