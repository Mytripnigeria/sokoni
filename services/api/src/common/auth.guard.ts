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

import { PrismaService } from '../prisma/prisma.service.js';
import { IS_ADMIN, IS_PUBLIC } from './public.decorator.js';
import type { AuthedRequest } from './auth-request.js';

/**
 * Global guard. Checks the `Authorization: Bearer <session token>` header on every route not marked @Public().
 * Staff routes (@AdminArea) are left to AdminGuard. Staff tokens never open customer routes.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const handler = context.getHandler();
    const type = context.getClass();
    if (this.reflector.getAllAndOverride<boolean>(IS_ADMIN, [handler, type])) return true;

    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [handler, type]);
    const request = context.switchToHttp().getRequest<Request>();

    const token = bearerToken(request);
    if (!token) {
      if (isPublic) return true;
      throw new UnauthorizedException('Sign in to continue');
    }

    const userId = await this.customerId(token);
    if (!userId) {
      // A public route still works for a visitor with a stale or staff token. It just has no user.
      if (isPublic) return true;
      throw new UnauthorizedException('Your session has expired. Sign in again.');
    }

    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { status: true } });
    if (!user || user.status !== 'ACTIVE') {
      if (isPublic) return true;
      throw new ForbiddenException(
        user?.status === 'BANNED' ? 'This account has been banned' : 'This account is suspended',
      );
    }

    (request as AuthedRequest).user = { id: userId };
    return true;
  }

  /** The customer id in a valid customer token, or undefined for a bad, expired or staff token. */
  private async customerId(token: string): Promise<string | undefined> {
    try {
      const payload = await this.jwt.verifyAsync<{ sub: string; typ?: string }>(token);
      return payload.typ === undefined ? payload.sub : undefined;
    } catch {
      return undefined;
    }
  }
}

function bearerToken(request: Request): string | undefined {
  const header = request.headers.authorization;
  if (!header?.startsWith('Bearer ')) return undefined;
  return header.slice('Bearer '.length).trim() || undefined;
}
