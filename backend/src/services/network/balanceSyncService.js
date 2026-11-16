/**
 * @file services/network/balanceSyncService.js
 * @description Real-Time Blockchain Balance Synchronization & Auto-Token Discovery.
 * Queries live JSON-RPC nodes and Blockscout explorer APIs to synchronize native
 * balances (ETH), detect incoming ERC-20 deposits (USDC, USDT), and auto-provision
 * asset wallets under vault accounts.
 */

import { prisma } from '../../db.js';

const SEPOLIA_RPCS = [
  'https://ethereum-sepolia-rpc.publicnode.com',
  'https://rpc.sepolia.org',
  'https://rpc2.sepolia.org',
];

const KNOWN_SEPOLIA_TOKENS = [
  {
    address: '0xf3f6f980917e9304D8dC9828A463BDf4b59239D4',
    symbol: 'USDC',
    name: 'USD Coin',
    decimals: 18,
  },
  {
    address: '0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238',
    symbol: 'USDC',
    name: 'Circle USD Coin',
    decimals: 6,
  },
  {
    address: '0x94a9D9AC8a22534E3FaCa9F4e7F2E2cf85d5E4C8',
    symbol: 'USDC',
    name: 'Aave USD Coin',
    decimals: 6,
  },
  {
    address: '0xaA8E23Fb1079EA71e0a56F48a2aA51851D8433D0',
    symbol: 'USDT',
    name: 'Tether USD',
    decimals: 6,
  },
];

// Throttle map to prevent redundant RPC hammering (TTL: 45s)
const syncThrottleMap = new Map();

async function fetchRpc(method, params) {
  for (const rpcUrl of SEPOLIA_RPCS) {
    try {
      const res = await fetch(rpcUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: Date.now(), method, params }),
        signal: AbortSignal.timeout(3000),
      });
      if (!res.ok) continue;
      const json = await res.json();
      if (json.result !== undefined) {
        return json.result;
      }
    } catch {
      // Try next RPC
    }
  }
  return null;
}

export const balanceSyncService = {
  /**
   * Synchronizes on-chain balances for all wallets in a tenant or specific vault.
   * Auto-provisions ERC-20 token wallets (e.g. USDC) when tokens are detected at an EVM address.
   */
  async syncVaultBalances(vaultId, options = {}) {
    const vault = await prisma.vaultAccount.findUnique({
      where: { id: vaultId },
      include: {
        wallets: {
          include: {
            addresses: true,
            balances: true,
            keyReference: true,
          },
        },
      },
    });

    if (!vault) return;

    // Find all EVM addresses across wallets in this vault
    const evmAddresses = new Set();
    let defaultKeyReferenceId = null;

    for (const w of vault.wallets) {
      if (w.chainKey.includes('sepolia') || w.chainKey.includes('ethereum') || w.assetId === 'ETH') {
        if (!defaultKeyReferenceId) defaultKeyReferenceId = w.keyReferenceId;
        for (const a of w.addresses) {
          if (a.address && a.address.startsWith('0x')) {
            evmAddresses.add(a.address.toLowerCase());
          }
        }
      }
    }

    const syncPromises = Array.from(evmAddresses).map((address) =>
      this.syncAddress(vault, address, defaultKeyReferenceId, options)
    );
    await Promise.allSettled(syncPromises);
  },

  /**
   * Syncs balances and detects incoming tokens for a single EVM address.
   */
  async syncAddress(vault, address, keyReferenceId, options = {}) {
    if (!address || !address.startsWith('0x')) return;
    const lowerAddr = address.toLowerCase();

    // Check throttle cache unless force flag is passed
    const now = Date.now();
    const lastSync = syncThrottleMap.get(lowerAddr) || 0;
    if (!options.force && now - lastSync < 45000) {
      return; // Recently synced; skip redundant public RPC calls
    }
    syncThrottleMap.set(lowerAddr, now);
    try {
      // 1. Query Native ETH Balance via JSON-RPC
      const rawEthHex = await fetchRpc('eth_getBalance', [address, 'latest']);
      if (rawEthHex) {
        const ethWei = BigInt(rawEthHex).toString();
        const ethWallet = vault.wallets.find(
          (w) => w.assetId === 'ETH' && w.chainKey.includes('sepolia')
        );
        if (ethWallet) {
          await this.updateWalletBalance(ethWallet.id, ethWei);
        }
      }

      // 2. Query ERC-20 Token Balances via Blockscout API
      let tokensFound = [];
      try {
        const bsRes = await fetch(
          `https://eth-sepolia.blockscout.com/api/v2/addresses/${address}/token-balances`,
          { signal: AbortSignal.timeout(3000) }
        );
        if (bsRes.ok) {
          const bsData = await bsRes.json();
          if (Array.isArray(bsData)) {
            for (const item of bsData) {
              if (item.token && item.value && BigInt(item.value) > 0n) {
                tokensFound.push({
                  contractAddress: item.token.address_hash,
                  symbol: item.token.symbol || 'ERC20',
                  name: item.token.name || 'Token',
                  decimals: Number(item.token.decimals) || 18,
                  value: item.value,
                });
              }
            }
          }
        }
      } catch {
        // Blockscout failed or timed out, fallback to direct RPC queries
      }

      // 3. Fallback: Query known token contracts directly via RPC eth_call
      if (tokensFound.length === 0) {
        for (const known of KNOWN_SEPOLIA_TOKENS) {
          try {
            const data = '0x70a08231000000000000000000000000' + address.slice(2);
            const callRes = await fetchRpc('eth_call', [{ to: known.address, data }, 'latest']);
            if (callRes && callRes !== '0x' && BigInt(callRes) > 0n) {
              tokensFound.push({
                contractAddress: known.address,
                symbol: known.symbol,
                name: known.name,
                decimals: known.decimals,
                value: BigInt(callRes).toString(),
              });
            }
          } catch {
            // Ignore individual token query error
          }
        }
      }

      // 4. Auto-Provision / Update Token Wallets in the Vault
      for (const token of tokensFound) {
        const symbol = token.symbol.toUpperCase();
        let tokenWallet = vault.wallets.find(
          (w) => w.assetId === symbol && w.chainKey.includes('sepolia')
        );

        if (!tokenWallet) {
          // Auto-provision asset wallet for this token sharing the EVM key & address
          tokenWallet = await prisma.wallet.create({
            data: {
              vaultAccountId: vault.id,
              assetId: symbol,
              chainKey: 'ethereum-sepolia',
              keyReferenceId: keyReferenceId || vault.wallets[0]?.keyReferenceId,
              status: 'ACTIVE',
              addresses: {
                create: {
                  address,
                  networkId: null,
                },
              },
              balances: {
                create: {
                  total: token.value,
                  available: token.value,
                  pending: '0',
                  locked: '0',
                },
              },
            },
            include: { addresses: true, balances: true },
          });
          vault.wallets.push(tokenWallet);
        } else {
          await this.updateWalletBalance(tokenWallet.id, token.value);
        }
      }

      // 5. Query and record incoming deposit transactions
      await this.syncDepositTransactions(address, vault);
    } catch (err) {
      console.warn(`[BalanceSync] Error syncing address ${address}:`, err.message);
    }
  },

  /**
   * Updates or creates a WalletBalance record.
   */
  async updateWalletBalance(walletId, balanceWei) {
    await prisma.walletBalance.upsert({
      where: { walletId },
      update: {
        total: balanceWei,
        available: balanceWei,
        updatedAt: new Date(),
      },
      create: {
        walletId,
        total: balanceWei,
        available: balanceWei,
        pending: '0',
        locked: '0',
      },
    });
  },

  /**
   * Pulls recent token transfers from Blockscout and records them in the Deposit table.
   */
  async syncDepositTransactions(address, vault) {
    try {
      const res = await fetch(
        `https://eth-sepolia.blockscout.com/api/v2/addresses/${address}/token-transfers`,
        { signal: AbortSignal.timeout(6000) }
      );
      if (!res.ok) return;

      const data = await res.json();
      const transfers = data.items || [];

      // Find or create Sepolia network in DB
      let network = await prisma.network.findFirst({
        where: { networkCode: 'ethereum-sepolia' },
      });
      if (!network) {
        network = await prisma.network.create({
          data: {
            networkCode: 'ethereum-sepolia',
            displayName: 'Ethereum Sepolia',
            chainId: 11155111,
            nativeAssetSymbol: 'ETH',
            confirmationBlocks: 1,
            finalityBlocks: 64,
            status: 'ACTIVE',
          },
        });
      }

      for (const t of transfers) {
        if (!t.to?.hash || t.to.hash.toLowerCase() !== address.toLowerCase()) continue;

        const txHash = t.transaction_hash;
        const amount = t.total?.value || '0';
        const fromAddress = t.from?.hash || '0x';
        const blockNumber = BigInt(t.block_number || 0);
        const blockHash = t.block_hash || '0x';
        const tokenSymbol = t.token?.symbol || 'USDC';

        // Find wallet for this asset
        const wallet = vault.wallets.find((w) => w.assetId === tokenSymbol) || vault.wallets[0];
        if (!wallet) continue;

        const existingDeposit = await prisma.deposit.findFirst({
          where: { txHash, walletId: wallet.id },
        });

        if (!existingDeposit) {
          await prisma.deposit.create({
            data: {
              tenantId: vault.tenantId,
              workspaceId: vault.workspaceId || null,
              vaultAccountId: vault.id,
              walletId: wallet.id,
              networkId: network.id,
              address,
              assetId: tokenSymbol,
              txHash,
              txIndex: t.log_index || 0,
              blockNumber,
              blockHash,
              fromAddress,
              amount,
              confirmations: 12,
              status: 'CONFIRMED',
              confirmedAt: new Date(),
            },
          });
        }
      }
    } catch (err) {
      // Non-critical, continue
    }
  },

  /**
   * Syncs balances for all vaults belonging to a tenant.
   */
  async syncTenantVaults(tenantId, options = {}) {
    const vaults = await prisma.vaultAccount.findMany({
      where: tenantId ? { tenantId } : {},
      select: { id: true },
    });
    await Promise.allSettled(vaults.map((v) => this.syncVaultBalances(v.id, options)));
  },
};
