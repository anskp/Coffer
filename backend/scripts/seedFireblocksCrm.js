/**
 * @file seedFireblocksCrm.js
 * @description Seeds exact Fireblocks CRM users, groups, and workspace matching the user's reference screenshot.
 */

import { prisma } from '../src/db.js';
import { passwordService } from '../src/services/passwordService.js';
import crypto from 'node:crypto';

async function seed() {
  console.log('[SEED-CRM] Starting Fireblocks CRM seed...');

  // 1. Get or create primary tenant
  let tenant = await prisma.tenant.findFirst({
    where: { name: 'COFFER Institutional Custody' },
  });
  if (!tenant) {
    tenant = await prisma.tenant.create({
      data: {
        name: 'COFFER Institutional Custody',
        status: 'ACTIVE',
      },
    });
  }

  // 2. Workspace "Copym"
  let workspace = await prisma.workspace.findFirst({
    where: { tenantId: tenant.id, name: 'Copym' },
  });
  if (!workspace) {
    workspace = await prisma.workspace.create({
      data: {
        tenantId: tenant.id,
        name: 'Copym',
        status: 'ACTIVE',
      },
    });
  }

  // 3. Group "All Users"
  let allUsersGroup = await prisma.group.findFirst({
    where: { tenantId: tenant.id, name: 'All Users' },
  });
  if (!allUsersGroup) {
    allUsersGroup = await prisma.group.create({
      data: {
        tenantId: tenant.id,
        name: 'All Users',
        description: 'Default organization-wide user quorum group',
      },
    });
  }

  const defaultPasswordHash = await passwordService.hashPassword('CofferAdmin2026!');

  // 4. Human Users matching screenshot:
  // - Rayif Aarif (rayif@copym.xyz, Non-signing Admin, All Users, Active)
  // - Nada Copym (nada@copym.xyz, Editor, All Users, Active)
  // - Ansab vk (ansab@copym.xyz, Editor, All Users, Active)
  const usersToSeed = [
    {
      name: 'Rayif Aarif',
      email: 'rayif@copym.xyz',
      role: 'ADMIN', // displays as Non-signing Admin
      status: 'ACTIVE',
    },
    {
      name: 'Nada Copym',
      email: 'nada@copym.xyz',
      role: 'OPERATOR', // displays as Editor
      status: 'ACTIVE',
    },
    {
      name: 'Ansab vk',
      email: 'ansab@copym.xyz',
      role: 'OPERATOR', // displays as Editor
      status: 'ACTIVE',
    },
  ];

  for (const u of usersToSeed) {
    let user = await prisma.user.findFirst({
      where: { email: u.email, tenantId: tenant.id },
    });
    if (!user) {
      user = await prisma.user.create({
        data: {
          tenantId: tenant.id,
          name: u.name,
          email: u.email,
          role: u.role,
          passwordHash: defaultPasswordHash,
          status: u.status,
        },
      });
    } else {
      user = await prisma.user.update({
        where: { id: user.id },
        data: { name: u.name, role: u.role, status: u.status },
      });
    }

    // Add membership to workspace
    const existingMembership = await prisma.workspaceMembership.findFirst({
      where: { workspaceId: workspace.id, userId: user.id },
    });
    if (!existingMembership) {
      await prisma.workspaceMembership.create({
        data: {
          workspaceId: workspace.id,
          userId: user.id,
          role: u.role,
        },
      });
    }

    // Add to "All Users" group
    const existingGroupMem = await prisma.groupMembership.findFirst({
      where: { groupId: allUsersGroup.id, userId: user.id },
    });
    if (!existingGroupMem) {
      await prisma.groupMembership.create({
        data: {
          groupId: allUsersGroup.id,
          userId: user.id,
        },
      });
    }
  }

  // 5. API Principals matching screenshot:
  // - API user: copym (Editor, All Users, Active)
  // - API user: anas (Non-signing Admin, No groups, Rejected)
  let pCopym = await prisma.apiPrincipal.findFirst({
    where: { tenantId: tenant.id, name: 'copym' },
  });
  if (!pCopym) {
    pCopym = await prisma.apiPrincipal.create({
      data: {
        tenantId: tenant.id,
        workspaceId: workspace.id,
        name: 'copym',
        apiKey: `cpr_key_${crypto.randomBytes(8).toString('hex')}`,
        publicKeyPem: 'RSA_PUBLIC_KEY_PEM',
        role: 'OPERATOR',
        status: 'ACTIVE',
      },
    });
    await prisma.apiCredential.create({
      data: {
        apiPrincipalId: pCopym.id,
        keyId: `key_live_${crypto.randomBytes(6).toString('hex')}`,
        secretHash: crypto.createHash('sha256').update('secret_copym_live').digest('hex'),
        status: 'ACTIVE',
      },
    });
  }

  let pAnas = await prisma.apiPrincipal.findFirst({
    where: { tenantId: tenant.id, name: 'anas' },
  });
  if (!pAnas) {
    pAnas = await prisma.apiPrincipal.create({
      data: {
        tenantId: tenant.id,
        workspaceId: workspace.id,
        name: 'anas',
        apiKey: `cpr_key_${crypto.randomBytes(8).toString('hex')}`,
        publicKeyPem: 'RSA_PUBLIC_KEY_PEM',
        role: 'ADMIN',
        status: 'REVOKED', // Shows as Rejected
        revokedAt: new Date(),
      },
    });
    await prisma.apiCredential.create({
      data: {
        apiPrincipalId: pAnas.id,
        keyId: `key_revoked_${crypto.randomBytes(6).toString('hex')}`,
        secretHash: crypto.createHash('sha256').update('secret_anas_revoked').digest('hex'),
        status: 'REVOKED',
        revokedAt: new Date(),
      },
    });
  }

  console.log('[SEED-CRM] Fireblocks CRM seed completed successfully!');
}

seed()
  .catch((err) => {
    console.error('[SEED-CRM] Error:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

