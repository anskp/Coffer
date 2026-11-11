/**
 * @file dtos/fireblocksTransformers.js
 * @description Translates COFFER internal Prisma entities to Fireblocks v2 API response contracts.
 */

export function transformVaultAccount(vault) {
  const assets = (vault.wallets || []).map(transformAssetWallet);

  return {
    id: vault.id,
    name: vault.name,
    assets,
    hiddenOnUI: vault.hidden,
    customerRefId: vault.customerRefId || undefined,
    autoFuel: vault.autoFuel,
    vaultType: vault.vaultType,
    createdAt: vault.createdAt ? new Date(vault.createdAt).toISOString() : undefined,
  };
}

export function transformAssetWallet(wallet) {
  const primaryAddress = wallet.addresses?.[0]?.address || wallet.address || '';
  const total = wallet.balances?.total || wallet.balanceTotal || '0';
  const available = wallet.balances?.available || wallet.balanceAvailable || '0';
  const pending = wallet.balances?.pending || wallet.balancePending || '0';
  const locked = wallet.balances?.locked || wallet.balanceFrozen || '0';
  const blockHeight = wallet.balances?.lastBlockNum ? wallet.balances.lastBlockNum.toString() : '0';

  return {
    id: wallet.assetId,
    total,
    available,
    pending,
    frozen: locked,
    lockedAmount: locked,
    blockHeight,
    address: primaryAddress,
    tag: undefined,
    status: wallet.status,
  };
}

export function transformTransaction(tx) {
  // Map internal status to Fireblocks status
  const statusMap = {
    QUEUED: 'QUEUED',
    PENDING_APPROVAL: 'PENDING_AUTHORIZATION',
    APPROVED: 'PENDING_SIGNATURE',
    SIGNING: 'PENDING_SIGNATURE',
    SIGNED: 'BROADCASTING',
    BROADCASTING: 'BROADCASTING',
    SUBMITTED: 'CONFIRMING',
    CONFIRMING: 'CONFIRMING',
    COMPLETED: 'COMPLETED',
    CANCELLED: 'CANCELLED',
    REJECTED: 'REJECTED',
    FAILED: 'FAILED',
    BLOCKED: 'BLOCKED',
  };

  const fireblocksStatus = statusMap[tx.status] || tx.status;

  return {
    id: tx.id,
    externalTxId: tx.externalTxId || undefined,
    status: fireblocksStatus,
    subStatus: tx.subStatus || undefined,
    txHash: tx.txHash || undefined,
    operation: 'TRANSFER',
    assetId: tx.assetId,
    source: {
      type: 'VAULT_ACCOUNT',
      id: tx.vaultAccountId,
      name: tx.vaultAccount?.name || undefined,
      subType: '',
    },
    destination: {
      type: tx.destinationType || 'ONE_TIME_ADDRESS',
      address: tx.destinationAddress,
      tag: tx.destinationTag || undefined,
      name: tx.destinationName || undefined,
    },
    amount: tx.amount,
    networkFee: tx.feeLimit || '0',
    netAmount: tx.amount,
    createdAt: new Date(tx.createdAt).getTime(),
    lastUpdated: new Date(tx.updatedAt || tx.createdAt).getTime(),
    numOfConfirmations: tx.confirmations || 0,
    blockInfo: tx.blockNumber ? { blockHeight: tx.blockNumber.toString() } : undefined,
    signedBy: tx.approvals?.filter((a) => a.action === 'APPROVE').map((a) => a.userId) || [],
    createdBy: tx.createdBy || tx.apiPrincipalId || 'system',
    note: tx.note || undefined,
  };
}

export function transformFeeEstimate(chainKey, feeData = {}) {
  const isEvm = chainKey.startsWith('ETH') || chainKey.startsWith('POLYGON') || chainKey.startsWith('BASE') || chainKey.startsWith('ARBITRUM');

  if (isEvm) {
    return {
      low: {
        networkFee: feeData.lowNetworkFee || '0.0001',
        gasPrice: feeData.lowGasPrice || '15',
        gasLimit: '21000',
        maxPriorityFeePerGas: '1.5',
        maxFeePerGas: '18',
      },
      medium: {
        networkFee: feeData.medNetworkFee || '0.0002',
        gasPrice: feeData.medGasPrice || '20',
        gasLimit: '21000',
        maxPriorityFeePerGas: '2.0',
        maxFeePerGas: '25',
      },
      high: {
        networkFee: feeData.highNetworkFee || '0.00035',
        gasPrice: feeData.highGasPrice || '30',
        gasLimit: '21000',
        maxPriorityFeePerGas: '3.0',
        maxFeePerGas: '35',
      },
    };
  }

  // UTXO / Solana
  return {
    low: { networkFee: '0.00005', feePerByte: '10' },
    medium: { networkFee: '0.0001', feePerByte: '18' },
    high: { networkFee: '0.0002', feePerByte: '30' },
  };
}

export function transformUser(user) {
  return {
    id: user.id,
    firstName: user.email.split('@')[0],
    lastName: 'Custody',
    email: user.email,
    role: user.role,
    status: user.status,
  };
}
