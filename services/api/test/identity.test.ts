import { describe, expect, it } from 'vitest';

import { DevIdentityVerifier } from '../src/auth/identity-verifier.js';

describe('DevIdentityVerifier', () => {
  const verifier = new DevIdentityVerifier();

  it('reads an email and display name from a dev token', async () => {
    await expect(verifier.verify('dev:Ada@Example.com|Ada Nwosu')).resolves.toEqual({
      sub: 'dev:ada@example.com',
      email: 'ada@example.com',
      emailVerified: true,
      name: 'Ada Nwosu',
    });
  });

  it('rejects anything that is not a dev token', async () => {
    await expect(verifier.verify('eyJhbGciOi...real-google-token')).rejects.toThrow('dev:<email>');
  });
});
