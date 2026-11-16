import { prisma } from '../src/db.js';

async function main() {
  console.log('--- Cleaning mock data from coffer_db ---');

  // Delete transactions, votes, transitions, intents
  if (prisma.approvalDecision) await prisma.approvalDecision.deleteMany({}).catch(() => {});
  if (prisma.approvalRequest) await prisma.approvalRequest.deleteMany({}).catch(() => {});
  if (prisma.transactionApproval) await prisma.transactionApproval.deleteMany({}).catch(() => {});
  if (prisma.transactionStateTransition) await prisma.transactionStateTransition.deleteMany({}).catch(() => {});
  if (prisma.deposit) await prisma.deposit.deleteMany({}).catch(() => {});
  if (prisma.ledgerEntry) await prisma.ledgerEntry.deleteMany({}).catch(() => {});
  if (prisma.transactionIntent) await prisma.transactionIntent.deleteMany({}).catch(() => {});
  if (prisma.outboxEvent) await prisma.outboxEvent.deleteMany({}).catch(() => {});

  // Delete balances, addresses, wallets, key associations
  if (prisma.balance) await prisma.balance.deleteMany({}).catch(() => {});
  if (prisma.address) await prisma.address.deleteMany({}).catch(() => {});
  if (prisma.walletKeyAssociation) await prisma.walletKeyAssociation.deleteMany({}).catch(() => {});
  if (prisma.wallet) await prisma.wallet.deleteMany({}).catch(() => {});

  // Delete all vaults
  if (prisma.vaultAccount) await prisma.vaultAccount.deleteMany({}).catch(() => {});

  // Delete test tenants created by test suites
  const allTenants = await prisma.tenant.findMany({ include: { users: true } });
  for (const t of allTenants) {
    if (
      t.name.includes('Test Tenant') ||
      t.name.includes('Part 5') ||
      t.name.includes('Emergency') ||
      t.name.includes('Policy Tenant') ||
      t.name.includes('Conformance') ||
      t.name.includes('DevPlatform') ||
      t.name.includes('Webhook Tenant') ||
      t.name.includes('Apex Custody 1794480')
    ) {
      await prisma.developerApiKey?.deleteMany({ where: { application: { tenantId: t.id } } }).catch(() => {});
      await prisma.developerApplication?.deleteMany({ where: { tenantId: t.id } }).catch(() => {});
      await prisma.session?.deleteMany({ where: { user: { tenantId: t.id } } }).catch(() => {});
      await prisma.workspaceMembership?.deleteMany({ where: { user: { tenantId: t.id } } }).catch(() => {});
      await prisma.user?.deleteMany({ where: { tenantId: t.id } }).catch(() => {});
      await prisma.policyVersion?.deleteMany({ where: { policy: { tenantId: t.id } } }).catch(() => {});
      await prisma.policy?.deleteMany({ where: { tenantId: t.id } }).catch(() => {});
      await prisma.workspace?.deleteMany({ where: { tenantId: t.id } }).catch(() => {});
      await prisma.tenant?.delete({ where: { id: t.id } }).catch(() => {});
    }
  }

  console.log('Cleanup finished!');
  const remaining = await prisma.tenant.findMany({ include: { users: true, vaultAccounts: true } });
  for (const r of remaining) {
    console.log(`Tenant: "${r.name}" | Users: ${r.users.map((u) => u.email).join(', ')} | Vaults: ${r.vaultAccounts.length}`);
  }
}

main()
  .catch((err) => console.error(err))
  .finally(() => prisma.$disconnect());

