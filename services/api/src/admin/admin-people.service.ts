import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { AdminUser, Prisma, Role, UserStatus } from '@prisma/client';

import { PrismaService } from '../prisma/prisma.service.js';
import { recordAudit } from './audit.js';
import { hashToken, newToken } from './credentials.js';
import type { AdminListQuery, RoleInput, StaffInviteDto, StaffUpdateDto } from './admin.dto.js';
import { pageArgs, pageOf, type Page } from './paging.js';
import { ADMIN_PERMISSIONS, SUPER_ADMIN_ROLE, isPermission, type AdminPermission } from './permissions.js';
import { csv, displayName } from './views.js';

const INVITE_VALID_MS = 72 * 60 * 60 * 1000;

export interface AdminCustomer {
  id: string;
  name: string;
  email: string;
  phone: string;
  city: string;
  orderCount: number;
  spendKobo: number;
  status: string;
  joinedAt: string;
}

export interface AdminStaff {
  id: string;
  name: string;
  email: string;
  role: string;
  roleName: string;
  status: string;
  lastActiveAt: string;
}

export interface StaffInviteResult {
  staff: AdminStaff;
  /** Shown once. Send it to the new staff member through a channel you trust. It expires in 72 hours. */
  setupToken: string;
  expiresAt: string;
}

export interface AdminRoleView {
  key: string;
  name: string;
  description: string;
  memberCount: number;
  permissions: string[];
  system: boolean;
}

/** The signed-in staff member as the people rules need them: who they are and what they are allowed to grant. */
export interface PeopleActor {
  id: string;
  permissions: string[];
}

@Injectable()
export class AdminPeopleService {
  constructor(private readonly prisma: PrismaService) {}

  // --- Customers and sellers as accounts ---

  async listCustomers(query: AdminListQuery): Promise<Page<AdminCustomer>> {
    const statuses = csv(query.status)?.filter((item): item is UserStatus => ['ACTIVE', 'SUSPENDED', 'BANNED'].includes(item));
    const search = query.q?.trim();
    const where: Prisma.UserWhereInput = {
      status: statuses ? { in: statuses } : undefined,
      ...(search
        ? {
            OR: [
              { fullName: { contains: search, mode: 'insensitive' } },
              { email: { contains: search, mode: 'insensitive' } },
              { phone: { contains: search } },
            ],
          }
        : {}),
    };
    const args = pageArgs(query);
    const [users, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        include: { addresses: { orderBy: { createdAt: 'desc' }, take: 1 } },
        orderBy: { createdAt: 'desc' },
        skip: args.skip,
        take: args.take,
      }),
      this.prisma.user.count({ where }),
    ]);
    const ids = users.map((user) => user.id);
    const [counts, spend] = await Promise.all([
      this.prisma.order.groupBy({ by: ['buyerId'], where: { buyerId: { in: ids } }, _count: { _all: true } }),
      this.prisma.order.groupBy({
        by: ['buyerId'],
        where: { buyerId: { in: ids }, status: { notIn: ['PENDING_PAYMENT', 'CANCELLED', 'REFUNDED'] } },
        _sum: { buyerTotalKobo: true },
      }),
    ]);
    const orderCounts = new Map(counts.map((row) => [row.buyerId, row._count._all]));
    const spends = new Map(spend.map((row) => [row.buyerId, Number(row._sum.buyerTotalKobo ?? 0n)]));

    return pageOf(
      users.map((user) => ({
        id: user.id,
        name: displayName(user),
        email: user.email ?? '',
        phone: user.phone ?? '',
        city: user.addresses[0]?.city ?? '',
        orderCount: orderCounts.get(user.id) ?? 0,
        spendKobo: spends.get(user.id) ?? 0,
        status: user.status,
        joinedAt: user.createdAt.toISOString(),
      })),
      total,
      args,
    );
  }

  /** Suspending or banning takes effect on the next request the account makes. Reactivating restores access. */
  async setAccountStatus(actor: { id: string }, userId: string, status: UserStatus): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('Account not found');
    if (user.status === status) return;
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: userId }, data: { status } });
      await recordAudit(tx, {
        actorId: actor.id,
        action: 'account.status',
        entityType: 'User',
        entityId: userId,
        label: displayName(user),
        details: { from: user.status, to: status },
      });
    });
  }

  // --- Staff ---

  async listStaff(query: AdminListQuery): Promise<AdminStaff[]> {
    const search = query.q?.trim();
    const rows = await this.prisma.adminUser.findMany({
      where: search ? { OR: [{ name: { contains: search, mode: 'insensitive' } }, { email: { contains: search, mode: 'insensitive' } }] } : undefined,
      include: { role: true },
      orderBy: { createdAt: 'asc' },
    });
    return rows.map(toStaffView);
  }

  async inviteStaff(actor: PeopleActor, input: StaffInviteDto): Promise<StaffInviteResult> {
    const email = input.email.toLowerCase();
    if (await this.prisma.adminUser.findUnique({ where: { email } })) {
      throw new ConflictException('A staff account already exists for this email');
    }
    await this.assertCanAssign(actor, input.role);
    const token = newToken();
    const expiresAt = new Date(Date.now() + INVITE_VALID_MS);
    const admin = await this.prisma.$transaction(async (tx) => {
      const created = await tx.adminUser.create({
        data: {
          name: input.name,
          email,
          roleKey: input.role,
          status: 'INVITED',
          inviteTokenHash: hashToken(token),
          inviteExpiresAt: expiresAt,
        },
        include: { role: true },
      });
      await recordAudit(tx, { actorId: actor.id, action: 'staff.invite', entityType: 'AdminUser', entityId: created.id, label: created.name, details: { role: input.role } });
      return created;
    });
    return { staff: toStaffView(admin), setupToken: token, expiresAt: expiresAt.toISOString() };
  }

  /** A new invite for someone who has not finished setting up. The old link and code stop working. */
  async resendInvite(actor: PeopleActor, id: string): Promise<StaffInviteResult> {
    const admin = await this.prisma.adminUser.findUnique({ where: { id }, include: { role: true } });
    if (!admin) throw new NotFoundException('Staff member not found');
    if (admin.status !== 'INVITED') throw new ConflictException('This person has already finished setting up');
    await this.assertCanAssign(actor, admin.roleKey);
    const token = newToken();
    const expiresAt = new Date(Date.now() + INVITE_VALID_MS);
    const updated = await this.prisma.$transaction(async (tx) => {
      const row = await tx.adminUser.update({
        where: { id },
        data: { inviteTokenHash: hashToken(token), inviteExpiresAt: expiresAt },
        include: { role: true },
      });
      await recordAudit(tx, { actorId: actor.id, action: 'staff.invite', entityType: 'AdminUser', entityId: id, label: row.name, details: { resent: true } });
      return row;
    });
    return { staff: toStaffView(updated), setupToken: token, expiresAt: expiresAt.toISOString() };
  }

  async updateStaff(actor: PeopleActor, id: string, input: StaffUpdateDto): Promise<AdminStaff> {
    const admin = await this.prisma.adminUser.findUnique({ where: { id }, include: { role: true } });
    if (!admin) throw new NotFoundException('Staff member not found');
    if (admin.status === 'INVITED') throw new ConflictException('Wait for this person to finish setting up before changing their access');
    if (id === actor.id && input.status === 'DISABLED') throw new BadRequestException('You cannot disable your own account');
    if (id === actor.id && input.role && input.role !== admin.roleKey) throw new BadRequestException('You cannot change your own role');
    if (input.role && input.role !== admin.roleKey) await this.assertCanAssign(actor, input.role);
    if (admin.roleKey === SUPER_ADMIN_ROLE && ((input.role && input.role !== SUPER_ADMIN_ROLE) || input.status === 'DISABLED')) {
      const others = await this.prisma.adminUser.count({ where: { roleKey: SUPER_ADMIN_ROLE, status: 'ACTIVE', NOT: { id } } });
      if (others === 0) throw new ConflictException('Keep at least one active super admin');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const row = await tx.adminUser.update({
        where: { id },
        data: { roleKey: input.role, status: input.status },
        include: { role: true },
      });
      await recordAudit(tx, {
        actorId: actor.id,
        action: 'staff.update',
        entityType: 'AdminUser',
        entityId: id,
        label: row.name,
        details: { from: { role: admin.roleKey, status: admin.status }, to: { role: row.roleKey, status: row.status } },
      });
      return row;
    });
    return toStaffView(updated);
  }

  // --- Roles ---

  async listRoles(): Promise<{ permissions: { key: string; label: string }[]; roles: AdminRoleView[] }> {
    const roles = await this.prisma.role.findMany({ include: { _count: { select: { members: true } } }, orderBy: [{ system: 'desc' }, { name: 'asc' }] });
    return {
      permissions: ADMIN_PERMISSIONS.map((permission) => ({ key: permission.key, label: permission.label })),
      roles: roles.map(toRoleView(roles)),
    };
  }

  async createRole(actor: PeopleActor, input: RoleInput): Promise<AdminRoleView> {
    if (!input.name) throw new BadRequestException('Give the role a name');
    const permissions = this.validPermissions(input.permissions ?? []);
    this.assertCanGrant(actor, permissions);
    const key = input.name.trim().toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_+|_+$/g, '');
    if (!key) throw new BadRequestException('Give the role a name with letters or numbers');
    if (await this.prisma.role.findUnique({ where: { key } })) throw new ConflictException('A role with this name already exists');
    const role = await this.prisma.$transaction(async (tx) => {
      const created = await tx.role.create({
        data: { key, name: input.name!.trim(), description: input.description ?? '', permissions },
      });
      await recordAudit(tx, { actorId: actor.id, action: 'role.create', entityType: 'Role', entityId: key, label: created.name, details: { permissions } });
      return created;
    });
    return { key: role.key, name: role.name, description: role.description, memberCount: 0, permissions: role.permissions, system: false };
  }

  async updateRole(actor: PeopleActor, key: string, input: RoleInput): Promise<AdminRoleView> {
    const role = await this.prisma.role.findUnique({ where: { key }, include: { _count: { select: { members: true } } } });
    if (!role) throw new NotFoundException('Role not found');
    if (key === SUPER_ADMIN_ROLE) throw new ConflictException('The super admin role always has every permission');
    const permissions = input.permissions ? this.validPermissions(input.permissions) : undefined;
    if (permissions) {
      this.assertCanGrant(actor, permissions);
      // Nobody can take away permissions from their own role. That would lock them out of changing it back.
      const own = await this.prisma.adminUser.findUnique({ where: { id: actor.id }, select: { roleKey: true } });
      if (own?.roleKey === key) {
        const dropped = role.permissions.filter((permission) => !permissions.includes(permission));
        if (dropped.length > 0) throw new BadRequestException('You cannot remove permissions from your own role');
      }
    }
    const updated = await this.prisma.$transaction(async (tx) => {
      const row = await tx.role.update({
        where: { key },
        data: { name: input.name?.trim(), description: input.description, permissions },
      });
      await recordAudit(tx, { actorId: actor.id, action: 'role.update', entityType: 'Role', entityId: key, label: row.name, details: { permissions: row.permissions } });
      return row;
    });
    return { key: updated.key, name: updated.name, description: updated.description, memberCount: role._count.members, permissions: updated.permissions, system: updated.system };
  }

  async deleteRole(actor: PeopleActor, key: string): Promise<void> {
    const role = await this.prisma.role.findUnique({ where: { key }, include: { _count: { select: { members: true } } } });
    if (!role) throw new NotFoundException('Role not found');
    if (key === SUPER_ADMIN_ROLE || role.system) throw new ConflictException('The built-in roles cannot be deleted');
    if (role._count.members > 0) throw new ConflictException('Move the staff in this role to another role first');
    await this.prisma.$transaction(async (tx) => {
      await tx.role.delete({ where: { key } });
      await recordAudit(tx, { actorId: actor.id, action: 'role.delete', entityType: 'Role', entityId: key, label: role.name });
    });
  }

  /** Staff can only give a role whose permissions they hold themselves. Otherwise they could raise their own access. */
  private async assertCanAssign(actor: PeopleActor, roleKey: string): Promise<void> {
    const role = await this.prisma.role.findUnique({ where: { key: roleKey } });
    if (!role) throw new BadRequestException('That role does not exist');
    this.assertCanGrant(actor, role.permissions);
  }

  private assertCanGrant(actor: PeopleActor, permissions: string[]): void {
    const missing = permissions.filter((permission) => !actor.permissions.includes(permission));
    if (missing.length > 0) {
      throw new ConflictException(`You cannot grant permissions you do not have: ${missing.join(', ')}`);
    }
  }

  private validPermissions(permissions: string[]): string[] {
    const unknown = permissions.filter((permission) => !isPermission(permission));
    if (unknown.length > 0) throw new BadRequestException(`Unknown permissions: ${unknown.join(', ')}`);
    return [...new Set(permissions)] as AdminPermission[];
  }
}

function toStaffView(admin: AdminUser & { role: Role }): AdminStaff {
  return {
    id: admin.id,
    name: admin.name,
    email: admin.email,
    role: admin.roleKey,
    roleName: admin.role.name,
    status: admin.status,
    lastActiveAt: (admin.lastActiveAt ?? admin.createdAt).toISOString(),
  };
}

function toRoleView(_all: unknown[]) {
  return (role: Role & { _count: { members: number } }): AdminRoleView => ({
    key: role.key,
    name: role.name,
    description: role.description,
    memberCount: role._count.members,
    permissions: role.permissions,
    system: role.system,
  });
}
