import { ServiceUnavailableException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';

import { GoogleIdentityVerifier } from '../src/auth/identity-verifier.js';

describe('GoogleIdentityVerifier', () => {
  it('can be built without client ids, and refuses sign-in with a message saying what to add', async () => {
    const verifier = new GoogleIdentityVerifier([]);
    const attempt = verifier.verify('any-token');
    await expect(attempt).rejects.toBeInstanceOf(ServiceUnavailableException);
    await expect(attempt).rejects.toThrow('GOOGLE_CLIENT_IDS');
  });
});
