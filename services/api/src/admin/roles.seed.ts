import type { PrismaClient } from '@prisma/client';

import { ALL_PERMISSIONS, SUPER_ADMIN_ROLE, type AdminPermission } from './permissions.js';

interface SystemRole {
  key: string;
  name: string;
  description: string;
  permissions: AdminPermission[];
}

/** The built-in roles. Their permissions can be edited later, except SUPER_ADMIN, which always has everything. */
export const SYSTEM_ROLES: SystemRole[] = [
  { key: SUPER_ADMIN_ROLE, name: 'Super admin', description: 'Full access, including staff and money settings.', permissions: ALL_PERMISSIONS },
  {
    key: 'OPERATIONS',
    name: 'Operations',
    description: 'Runs the catalogue, listings, packages, orders and deliveries.',
    permissions: ['dashboard.view', 'listings.moderate', 'catalogue.manage', 'packages.manage', 'orders.manage', 'customers.manage', 'audit.view'],
  },
  {
    key: 'TRUST_AND_SAFETY',
    name: 'Trust and safety',
    description: 'Verifies sellers and works through reports and disputes.',
    permissions: ['dashboard.view', 'listings.moderate', 'sellers.verify', 'reports.resolve', 'customers.manage', 'disputes.resolve', 'audit.view'],
  },
  { key: 'FINANCE', name: 'Finance', description: 'Approves payouts and reviews transactions.', permissions: ['dashboard.view', 'payouts.approve', 'orders.manage', 'audit.view'] },
  { key: 'SUPPORT', name: 'Support', description: 'Answers buyers and sellers. Read-only on money.', permissions: ['dashboard.view', 'orders.manage', 'notifications.send'] },
];

/**
 * Makes sure the built-in roles exist. Safe to run at every start: a built-in role keeps any edits made to it, and only
 * SUPER_ADMIN is reset to every permission.
 */
export async function seedSystemRoles(prisma: Pick<PrismaClient, 'role'>): Promise<void> {
  for (const role of SYSTEM_ROLES) {
    await prisma.role.upsert({
      where: { key: role.key },
      create: { key: role.key, name: role.name, description: role.description, permissions: role.permissions, system: true },
      update: role.key === SUPER_ADMIN_ROLE ? { name: role.name, description: role.description, permissions: role.permissions, system: true } : { system: true },
    });
  }
}
