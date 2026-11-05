/** Everything a staff member can be allowed to do. Routes name one of these with @Can(). */
export const ADMIN_PERMISSIONS = [
  { key: 'dashboard.view', label: 'View dashboard' },
  { key: 'listings.moderate', label: 'Moderate listings' },
  { key: 'catalogue.manage', label: 'Manage catalogue and locations' },
  { key: 'packages.manage', label: 'Manage packages' },
  { key: 'sellers.verify', label: 'Verify sellers' },
  { key: 'reports.resolve', label: 'Resolve reports' },
  { key: 'customers.manage', label: 'Suspend and ban accounts' },
  { key: 'orders.manage', label: 'Manage orders and deliveries' },
  { key: 'disputes.resolve', label: 'Resolve disputes' },
  { key: 'payouts.approve', label: 'Approve payouts' },
  { key: 'settings.manage', label: 'Edit fees and settings' },
  { key: 'notifications.send', label: 'Send notifications' },
  { key: 'staff.manage', label: 'Manage staff and roles' },
  { key: 'audit.view', label: 'View audit log' },
] as const;

export type AdminPermission = (typeof ADMIN_PERMISSIONS)[number]['key'];

export const ALL_PERMISSIONS: AdminPermission[] = ADMIN_PERMISSIONS.map((permission) => permission.key);

/** The role that always has every permission and cannot be edited or deleted. */
export const SUPER_ADMIN_ROLE = 'SUPER_ADMIN';

export function isPermission(value: string): value is AdminPermission {
  return (ALL_PERMISSIONS as string[]).includes(value);
}

export function hasPermission(granted: readonly string[], permission: AdminPermission): boolean {
  return granted.includes(permission);
}
