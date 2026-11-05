import { ConflictException, Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { User } from '@prisma/client';

import { hashPassword, newToken, verifyPassword } from '../admin/credentials.js';
import { APP_CONFIG } from '../config/config.module.js';
import type { AppConfig } from '../config/config.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { IdentityVerifier } from './identity-verifier.js';

export interface SignInResult {
  accessToken: string;
  user: { id: string; email: string | null; fullName: string | null; hasPhone: boolean };
}

export interface EmailSignUpInput {
  email: string;
  password: string;
  fullName: string;
}

@Injectable()
export class AuthService {
  /** Hash checked when the email is unknown, so a wrong email and a wrong password take the same time. */
  private dummyHash: Promise<string> | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly verifier: IdentityVerifier,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  /**
   * Signs in with Google. A new Google account creates a user. An existing user with the same verified email
   * is linked to the Google account, so one person does not end up with two accounts.
   *
   * Linking clears any password on that account. The password may have been set by someone who never proved they
   * own the email, and Google has just proved the owner. Email sign-up does not verify addresses yet.
   */
  async signInWithGoogle(idToken: string): Promise<SignInResult> {
    const identity = await this.verifier.verify(idToken);

    let user = await this.prisma.user.findUnique({ where: { googleSub: identity.sub } });
    if (!user && identity.email) {
      const byEmail = await this.prisma.user.findUnique({ where: { email: identity.email } });
      if (byEmail) {
        if (!identity.emailVerified) {
          throw new ConflictException('This email is not verified with Google, so it cannot be linked');
        }
        user = await this.prisma.user.update({
          where: { id: byEmail.id },
          data: { googleSub: identity.sub, passwordHash: null },
        });
      }
    }
    if (!user) {
      user = await this.prisma.user.create({
        data: {
          googleSub: identity.sub,
          email: identity.email,
          fullName: identity.name,
        },
      });
    }

    return this.session(user);
  }

  /** Creates an account with an email and password. Google accounts and existing emails are refused. */
  async signUpWithEmail(input: EmailSignUpInput): Promise<SignInResult> {
    const email = normaliseEmail(input.email);
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) throw new ConflictException('An account already exists for this email. Sign in instead.');

    try {
      const user = await this.prisma.user.create({
        data: { email, fullName: input.fullName.trim(), passwordHash: await hashPassword(input.password) },
      });
      return this.session(user);
    } catch (error) {
      // Two sign-ups for the same email at once. The unique index lets one through.
      if (isUniqueViolation(error)) {
        throw new ConflictException('An account already exists for this email. Sign in instead.');
      }
      throw error;
    }
  }

  /** Signs in with email and password. Every failure gives the same message, so the response does not reveal which emails have accounts. */
  async signInWithEmail(email: string, password: string): Promise<SignInResult> {
    const user = await this.prisma.user.findUnique({ where: { email: normaliseEmail(email) } });
    const storedHash = user?.passwordHash ?? (await this.unknownHash());
    const matches = await verifyPassword(password, storedHash);
    if (!user?.passwordHash || !matches) throw new UnauthorizedException('Email or password is incorrect');
    return this.session(user);
  }

  private unknownHash(): Promise<string> {
    this.dummyHash ??= hashPassword(newToken());
    return this.dummyHash;
  }

  private async session(user: User): Promise<SignInResult> {
    const accessToken = await this.jwt.signAsync({ sub: user.id }, { expiresIn: this.config.jwtTtlSeconds });
    return {
      accessToken,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        hasPhone: Boolean(user.phone),
      },
    };
  }
}

function normaliseEmail(email: string): string {
  return email.trim().toLowerCase();
}

function isUniqueViolation(error: unknown): boolean {
  return typeof error === 'object' && error !== null && (error as { code?: unknown }).code === 'P2002';
}
