/**
 * @file seed.js
 * @description Production-Grade Baseline Seed for COFFER Institutional Custody.
 * Provisions root administrative credentials and initial TAP governance policy.
 * Strictly ZERO mock vaults, ZERO fake wallets, and ZERO simulated balances.
 */

import { PrismaClient } from '@prisma/client';
import { passwordService } from '../src/services/passwordService.js';

const prisma = new PrismaClient();

async function main() {
  console.log('[SEED] Initializing clean COFFER baseline infrastructure...');

  // 1. Root Institution Tenant & Primary Workspace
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
        name: 'Main Treasury',
      },
    },
    update: {},
    create: {
      tenantId: tenant.id,
      name: 'Main Treasury',
      status: 'ACTIVE',
    },
  });

  // 2. Cryptographically Hashed Root Administrator
  const adminPasswordHash = await passwordService.hashPassword('Admin123!');
  const adminUser = await prisma.user.upsert({
    where: { email: 'admin@coffer.local' },
    update: {
      passwordHash: adminPasswordHash,
      role: 'ADMIN',
      status: 'ACTIVE',
    },
    create: {
      tenantId: tenant.id,
      name: 'Master Custody Admin',
      email: 'admin@coffer.local',
      passwordHash: adminPasswordHash,
      role: 'ADMIN',
      status: 'ACTIVE',
    },
  });

  // 3. Workspace Membership
  await prisma.workspaceMembership.upsert({
    where: {
      workspaceId_userId: {
        workspaceId: workspace.id,
        userId: adminUser.id,
      },
    },
    update: { role: 'ADMIN' },
    create: {
      workspaceId: workspace.id,
      userId: adminUser.id,
      role: 'ADMIN',
    },
  });

  // 4. Baseline Institutional Security Policy (TAP)
  let defaultPolicy = await prisma.policy.findFirst({
    where: { tenantId: tenant.id },
    include: { versions: true },
  });

  if (!defaultPolicy) {
    defaultPolicy = await prisma.policy.create({
      data: {
        id: 'pol_default_01',
        tenantId: tenant.id,
        name: 'Institutional Dual-Control Governance Policy',
        status: 'ACTIVE',
        versions: {
          create: {
            versionNumber: 1,
            rulesJson: [
              {
                id: 'rule_amount_threshold',
                type: 'AMOUNT_THRESHOLD',
                thresholdUSD: 10000,
                requiredApprovers: 2,
                roles: ['OWNER', 'ADMIN', 'SIGNER'],
              },
              {
                id: 'rule_network_scope',
                type: 'NETWORK_SCOPE',
                enabled: true,
                allowedNetworks: [
                  'ethereum-sepolia',
                  'ethereum-mainnet',
                  'bnb-testnet',
                  'bnb-mainnet',
                  'polygon-amoy',
                  'polygon-mainnet',
                  'bitcoin-testnet',
                  'bitcoin-mainnet',
                  'solana-devnet',
                  'solana-mainnet',
                  'tron-nile',
                  'tron-mainnet',
                ],
              },
              {
                id: 'rule_allowlist_only',
                type: 'DESTINATION_ALLOWLIST',
                enforceAllowlist: false,
              },
            ],
          },
        },
      },
      include: { versions: true },
    });
  }

  console.log('[SEED] Clean baseline complete: Root Admin and TAP Governance active (0 mock vaults / 0 mock txs).');
}

main()
  .catch((e) => {
    console.error('[SEED] Error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
