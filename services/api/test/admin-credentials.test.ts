import { describe, expect, it } from 'vitest';

import { hashPassword, hashToken, verifyPassword } from '../src/admin/credentials.js';
import { ALL_PERMISSIONS, hasPermission } from '../src/admin/permissions.js';

describe('admin credentials', () => {
  it('checks a password against its hash and never stores the password itself', async () => {
    const stored = await hashPassword('correct horse battery');
    expect(stored).not.toContain('correct horse');
    expect(await verifyPassword('correct horse battery', stored)).toBe(true);
    expect(await verifyPassword('wrong horse battery', stored)).toBe(false);
    expect(await verifyPassword('correct horse battery', 'not-a-hash')).toBe(false);
    expect(await hashPassword('same password')).not.toBe(await hashPassword('same password'));
  });

  it('stores a one-way hash of invite tokens', () => {
    expect(hashToken('abc')).toHaveLength(64);
    expect(hashToken('abc')).toBe(hashToken('abc'));
    expect(hashToken('abc')).not.toBe(hashToken('abd'));
  });
});

describe('admin permissions', () => {
  it('lists fourteen permissions, and grants are checked against what a role holds', () => {
    expect(ALL_PERMISSIONS).toHaveLength(14);
    expect(hasPermission(ALL_PERMISSIONS, 'settings.manage')).toBe(true);
    expect(hasPermission(['orders.manage'], 'payouts.approve')).toBe(false);
    expect(hasPermission(['orders.manage', 'payouts.approve'], 'payouts.approve')).toBe(true);
  });
});
