import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { AdminUser, Role } from '@prisma/client';

import { APP_CONFIG } from '../config/config.module.js';
import type { AppConfig } from '../config/config.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ADMIN_TOKEN_TYPE } from './admin.guard.js';
import { hashPassword, hashToken, verifyPassword } from './credentials.js';
import type { AdminActivateDto, AdminLoginDto } from './admin.dto.js';
import type { AdminPermission } from './permissions.js';

/** Wrong passwords in a row before the account is locked. */
export const LOCK_AFTER_FAILURES = 5;
export const LOCK_MS = 15 * 60 * 1000;

export interface AdminProfile {
  id: string;
  name: string;
  email: string;
  role: string;
  roleName: string;
  permissions: AdminPermission[];
}

export interface AdminSignIn {
  accessToken: string;
  admin: AdminProfile;
}

/** Used when the email is unknown, so a wrong email takes as long to reject as a wrong password. */
let decoyHash: Promise<string> | undefined;

@Injectable()
export class AdminAuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  /** Email and password. A correct pair starts the staff session. */
  async login(input: AdminLoginDto): Promise<AdminSignIn> {
    const admin = await this.prisma.adminUser.findUnique({
      where: { email: input.email.toLowerCase() },
      include: { role: true },
    });
    if (admin) this.assertNotLocked(admin);

    const passwordOk = admin?.passwordHash
      ? await verifyPassword(input.password, admin.passwordHash)
      : await verifyPassword(input.password, await (decoyHash ??= hashPassword('decoy-password-for-timing')));

    if (!admin || !passwordOk) {
      if (admin) await this.recordFailure(admin.id);
      throw new UnauthorizedException('Email or password is wrong');
    }
    if (admin.status === 'INVITED') {
      throw new ForbiddenException('Finish setting up your account with the link you were sent');
    }
    if (admin.status !== 'ACTIVE') throw new ForbiddenException('This staff account is disabled');

    if (admin.failedLogins > 0 || admin.lockedUntil) {
      await this.prisma.adminUser.update({ where: { id: admin.id }, data: { failedLogins: 0, lockedUntil: null } });
    }
    return this.session(admin);
  }

  /** A new staff member chooses a password through their invite link. The link works once. */
  async activate(input: AdminActivateDto): Promise<AdminSignIn> {
    const admin = await this.prisma.adminUser.findUnique({
      where: { inviteTokenHash: hashToken(input.setupToken) },
      include: { role: true },
    });
    if (!admin || !admin.inviteExpiresAt || admin.inviteExpiresAt.getTime() < Date.now()) {
      throw new BadRequestException('This setup link has expired. Ask a super admin to send a new one.');
    }
    if (admin.status !== 'INVITED') throw new ConflictException('This account is already set up');

    const updated = await this.prisma.adminUser.update({
      where: { id: admin.id },
      data: {
        status: 'ACTIVE',
        passwordHash: await hashPassword(input.password),
        inviteTokenHash: null,
        inviteExpiresAt: null,
        lastActiveAt: new Date(),
        failedLogins: 0,
        lockedUntil: null,
      },
      include: { role: true },
    });
    return this.session(updated);
  }

  async profile(adminId: string): Promise<AdminProfile> {
    return toProfile(await this.prisma.adminUser.findUniqueOrThrow({ where: { id: adminId }, include: { role: true } }));
  }

  private assertNotLocked(admin: AdminUser): void {
    if (admin.lockedUntil && admin.lockedUntil.getTime() > Date.now()) {
      const minutes = Math.ceil((admin.lockedUntil.getTime() - Date.now()) / 60_000);
      throw new HttpException(
        `Too many failed attempts. Try again in ${minutes} minute${minutes === 1 ? '' : 's'}.`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  /** Counts a wrong password. The fifth in a row locks the account for 15 minutes. */
  private async recordFailure(adminId: string): Promise<void> {
    const updated = await this.prisma.adminUser.update({
      where: { id: adminId },
      data: { failedLogins: { increment: 1 } },
    });
    if (updated.failedLogins >= LOCK_AFTER_FAILURES) {
      await this.prisma.adminUser.update({
        where: { id: adminId },
        data: { failedLogins: 0, lockedUntil: new Date(Date.now() + LOCK_MS) },
      });
    }
  }

  private async session(admin: AdminUser & { role: Role }): Promise<AdminSignIn> {
    const accessToken = await this.jwt.signAsync(
      { sub: admin.id, typ: ADMIN_TOKEN_TYPE },
      { expiresIn: this.config.adminTtlSeconds },
    );
    return { accessToken, admin: toProfile(admin) };
  }
}

export function toProfile(admin: AdminUser & { role: Role }): AdminProfile {
  return {
    id: admin.id,
    name: admin.name,
    email: admin.email,
    role: admin.roleKey,
    roleName: admin.role.name,
    permissions: admin.role.permissions as AdminPermission[],
  };
}
