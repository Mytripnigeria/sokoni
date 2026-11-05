import { ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { OAuth2Client } from 'google-auth-library';

/** The identity fields we keep from a verified Google ID token. */
export interface VerifiedIdentity {
  /** Google's stable account id. */
  sub: string;
  email: string | undefined;
  emailVerified: boolean;
  name: string | undefined;
}

/** Turns an ID token from the mobile app into a verified identity, or throws. */
export abstract class IdentityVerifier {
  abstract verify(idToken: string): Promise<VerifiedIdentity>;
}

/**
 * Verifies real Google ID tokens against the configured OAuth client ids (the audience). With no client ids the API
 * still starts, and Google sign-in is refused with a message saying what to configure.
 */
export class GoogleIdentityVerifier extends IdentityVerifier {
  private readonly client = new OAuth2Client();

  constructor(private readonly clientIds: string[]) {
    super();
  }

  async verify(idToken: string): Promise<VerifiedIdentity> {
    if (this.clientIds.length === 0) {
      throw new ServiceUnavailableException('Google sign-in is not set up yet: add GOOGLE_CLIENT_IDS to the API environment.');
    }
    let payload;
    try {
      const ticket = await this.client.verifyIdToken({ idToken, audience: this.clientIds });
      payload = ticket.getPayload();
    } catch {
      throw new UnauthorizedException('Google sign-in could not be verified. Try again.');
    }
    if (!payload?.sub) throw new UnauthorizedException('Google sign-in could not be verified. Try again.');
    return {
      sub: payload.sub,
      email: payload.email,
      emailVerified: payload.email_verified === true,
      name: payload.name,
    };
  }
}

/**
 * Dev-only verifier used when DEV_MOCKS=true. Accepts `dev:<email>|<display name>` in place of a Google token,
 * so the sign-in flow can be exercised without Google credentials.
 */
export class DevIdentityVerifier extends IdentityVerifier {
  /** With `google`, real Google tokens are verified too, so the device's Google sign-in works against the dev API. */
  constructor(private readonly google?: IdentityVerifier) {
    super();
  }

  async verify(idToken: string): Promise<VerifiedIdentity> {
    const match = /^dev:([^|]+)\|?(.*)$/.exec(idToken);
    if (!match) {
      if (this.google) return this.google.verify(idToken);
      throw new UnauthorizedException('Dev sign-in expects dev:<email>|<name>');
    }
    const email = match[1]!.trim().toLowerCase();
    const name = match[2]?.trim() || undefined;
    return { sub: `dev:${email}`, email, emailVerified: true, name };
  }
}
