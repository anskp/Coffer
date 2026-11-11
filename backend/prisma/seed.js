/**
 * @file seed.js
 * @description Seeds initial institutional workspace, vaults, keys, and policy into coffer_db.
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('[SEED] Seeding COFFER database...');

  // 1. Tenant & Workspace
  const tenant = await prisma.tenant.upsert({
    where: { name: 'COFFER Institutional Custody' },
    update: {},
    create: {
      name: 'COFFER Institutional Custody',
      status: 'ACTIVE',
    },
  });

  const workspace = await prisma.workspace.upsert({
    where: {
      tenantId_name: {
        tenantId: tenant.id,
        name: 'Primary Treasury Workspace',
      },
    },
    update: {},
    create: {
      tenantId: tenant.id,
      name: 'Primary Treasury Workspace',
      status: 'ACTIVE',
    },
  });

  // 2. Admin User
  const adminUser = await prisma.user.upsert({
    where: { email: 'admin@coffer.local' },
    update: {},
    create: {
      tenantId: tenant.id,
      email: 'admin@coffer.local',
      passwordHash: 'argon2id_mock_hash_for_development',
      role: 'ADMIN',
    },
  });

  // 3. API Principal
  await prisma.apiPrincipal.upsert({
    where: { apiKey: 'coffer_api_key_default' },
    update: {},
    create: {
      tenantId: tenant.id,
      workspaceId: workspace.id,
      name: 'Default Fireblocks Integration Key',
      apiKey: 'coffer_api_key_default',
      publicKeyPem: '-----BEGIN PUBLIC KEY-----\nMIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEA0u9...\n-----END PUBLIC KEY-----',
      role: 'ADMIN',
      status: 'ACTIVE',
    },
  });

  // 4. MPC Key References
  const ethKeyRef = await prisma.keyReference.upsert({
    where: { publicKey: '044f355bdcb7cc0af728ef3cceb9615d90684bb5b2ca5f859ab0f0b704075871aa385b6b1b8ead809ca67454d9683fcf2ba03456d6fe2c4abe2b07f0fbdbb606c8' },
    update: {},
    create: {
      publicKey: '044f355bdcb7cc0af728ef3cceb9615d90684bb5b2ca5f859ab0f0b704075871aa385b6b1b8ead809ca67454d9683fcf2ba03456d6fe2c4abe2b07f0fbdbb606c8',
      curve: 'SECP256K1',
      threshold: 2,
      totalShares: 3,
      clusterId: 'cluster-prod-01',
      status: 'ACTIVE',
    },
  });

  // 5. Vault Accounts
  const treasuryVault = await prisma.vaultAccount.upsert({
    where: {
      workspaceId_name: {
        workspaceId: workspace.id,
        name: 'Cold Treasury Vault',
      },
    },
    update: {},
    create: {
      tenantId: tenant.id,
      workspaceId: workspace.id,
      name: 'Cold Treasury Vault',
      vaultType: 'TREASURY',
      autoFuel: false,
      hidden: false,
      customerRefId: 'treasury_cold_01',
    },
  });

  const operationalVault = await prisma.vaultAccount.upsert({
    where: {
      workspaceId_name: {
        workspaceId: workspace.id,
        name: 'Operational Hot Vault',
      },
    },
    update: {},
    create: {
      tenantId: tenant.id,
      workspaceId: workspace.id,
      name: 'Operational Hot Vault',
      vaultType: 'OPERATIONAL',
      autoFuel: true,
      hidden: false,
      customerRefId: 'ops_hot_01',
    },
  });

  // 6. Wallets & Balances
  const ethWallet = await prisma.wallet.upsert({
    where: {
      vaultAccountId_assetId: {
        vaultAccountId: treasuryVault.id,
        assetId: 'ETH',
      },
    },
    update: {},
    create: {
      vaultAccountId: treasuryVault.id,
      assetId: 'ETH',
      chainKey: 'ETH_SEPOLIA',
      keyReferenceId: ethKeyRef.id,
      addresses: {
        create: {
          address: '0x1D9707Fa6Fea5c2d9F90Ddb7534C13ff9160bA32',
        },
      },
      balances: {
        create: {
          total: '5500000000000000000', // 5.5 ETH
          available: '5500000000000000000',
          pending: '0',
          locked: '0',
          lastBlockNum: 7120450n,
        },
      },
    },
  });

  const btcWallet = await prisma.wallet.upsert({
    where: {
      vaultAccountId_assetId: {
        vaultAccountId: treasuryVault.id,
        assetId: 'BTC',
      },
    },
    update: {},
    create: {
      vaultAccountId: treasuryVault.id,
      assetId: 'BTC',
      chainKey: 'BTC_TESTNET4',
      keyReferenceId: ethKeyRef.id,
      addresses: {
        create: {
          address: 'tb1q9s8gf2tvdw0s3jn54khce6mua7l09x8gf2tvd',
        },
      },
      balances: {
        create: {
          total: '125000000', // 1.25 BTC (in sats)
          available: '125000000',
          pending: '0',
          locked: '0',
          lastBlockNum: 290124n,
        },
      },
    },
  });

  // 7. Policy Engine (TAP)
  let defaultPolicy = await prisma.policy.findFirst({
    where: { tenantId: tenant.id },
    include: { versions: true },
  });

  if (!defaultPolicy) {
    defaultPolicy = await prisma.policy.create({
      data: {
        id: 'pol_default_01',
        tenantId: tenant.id,
        name: 'Institutional Dual-Control Policy',
        status: 'ACTIVE',
        versions: {
          create: {
            versionNumber: 1,
            rulesJson: [
              {
                id: 'rule_max_amount',
                type: 'AMOUNT_THRESHOLD',
                thresholdUSD: 10000,
                requiredApprovers: 2,
                roles: ['ADMIN', 'SIGNER'],
              },
              {
                id: 'rule_allowlist_only',
                type: 'DESTINATION_ALLOWLIST',
                enforceAllowlist: true,
              },
            ],
          },
        },
      },
      include: { versions: true },
    });
  }

  const activePolicyVersionId = defaultPolicy.versions[0]?.id || null;

  // 8. Sample Transactions
  await prisma.transactionIntent.upsert({
    where: {
      tenantId_externalTxId: {
        tenantId: tenant.id,
        externalTxId: 'ext_tx_sample_01',
      },
    },
    update: {},
    create: {
      tenantId: tenant.id,
      vaultAccountId: treasuryVault.id,
      sourceWalletId: ethWallet.id,
      externalTxId: 'ext_tx_sample_01',
      assetId: 'ETH',
      chainKey: 'ETH_SEPOLIA',
      destinationAddress: '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045',
      amount: '500000000000000000', // 0.5 ETH
      feeLimit: '0.00035',
      priority: 'MEDIUM',
      status: 'COMPLETED',
      txHash: '0x8f2d5e1b4c9a3d7e8f0a2b4c6e8d1a3f5b7c9e1a3b5d7f9a1c3e5b7d9f1a3b5c',
      confirmations: 16,
      blockNumber: 7120400n,
    },
  });

  await prisma.transactionIntent.upsert({
    where: {
      tenantId_externalTxId: {
        tenantId: tenant.id,
        externalTxId: 'ext_tx_sample_02',
      },
    },
    update: {},
    create: {
      tenantId: tenant.id,
      vaultAccountId: treasuryVault.id,
      sourceWalletId: ethWallet.id,
      externalTxId: 'ext_tx_sample_02',
      assetId: 'ETH',
      chainKey: 'ETH_SEPOLIA',
      destinationAddress: '0x220866B1A2219f40e72f5c628B65D54268cA3A9D',
      amount: '2000000000000000000', // 2.0 ETH
      feeLimit: '0.00045',
      priority: 'HIGH',
      status: 'PENDING_APPROVAL',
      policyVersionId: activePolicyVersionId,
    },
  });

  console.log('[SEED] Database seeding complete: Tenant, Workspace, Vaults, Wallets, Policy & Sample Txs created!');
}

main()
  .catch((e) => {
    console.error('[SEED] Error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
