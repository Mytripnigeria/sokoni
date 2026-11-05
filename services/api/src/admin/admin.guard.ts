import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';

import { ADMIN_PERMISSION } from '../common/public.decorator.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { hasPermission, type AdminPermission } from './permissions.js';

/** Who is calling a staff route. Set by AdminGuard. Permissions come from the role at the time of the request. */
export interface AdminSession {
  id: string;
  name: string;
  email: string;
  roleKey: string;
  roleName: string;
  permissions: string[];
}

export type AdminRequest = Request & { admin: AdminSession };

/** A staff token carries `typ: 'admin'`. Customer tokens do not, so they can never pass here. */
export const ADMIN_TOKEN_TYPE = 'admin';

const ACTIVITY_WRITE_EVERY_MS = 5 * 60 * 1000;

/** Checks the staff session, that the account is active, and that its role has the route's permission. */
@Injectable()
export class AdminGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const token = bearerToken(request);
    if (!token) throw new UnauthorizedException('Sign in to continue');

    let payload: { sub: string; typ?: string };
    try {
      payload = await this.jwt.verifyAsync<{ sub: string; typ?: string }>(token);
    } catch {
      throw new UnauthorizedException('Your session has expired. Sign in again.');
    }
    if (payload.typ !== ADMIN_TOKEN_TYPE) throw new UnauthorizedException('Sign in to the admin dashboard');

    const admin = await this.prisma.adminUser.findUnique({ where: { id: payload.sub }, include: { role: true } });
    if (!admin || admin.status !== 'ACTIVE') {
      throw new ForbiddenException('This staff account is not active');
    }

    const permission = this.reflector.getAllAndOverride<AdminPermission | undefined>(ADMIN_PERMISSION, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (permission && !hasPermission(admin.role.permissions, permission)) {
      throw new ForbiddenException('Your role does not allow this');
    }

    const session: AdminSession = {
      id: admin.id,
      name: admin.name,
      email: admin.email,
      roleKey: admin.roleKey,
      roleName: admin.role.name,
      permissions: [...admin.role.permissions],
    };
    (request as AdminRequest).admin = session;

    if (!admin.lastActiveAt || Date.now() - admin.lastActiveAt.getTime() > ACTIVITY_WRITE_EVERY_MS) {
      await this.prisma.adminUser.update({ where: { id: admin.id }, data: { lastActiveAt: new Date() } });
    }
    return true;
  }
}

function bearerToken(request: Request): string | undefined {
  const header = request.headers.authorization;
  if (!header?.startsWith('Bearer ')) return undefined;
  return header.slice('Bearer '.length).trim() || undefined;
}
