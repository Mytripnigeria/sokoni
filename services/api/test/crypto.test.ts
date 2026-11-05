import { randomBytes } from 'node:crypto';

import { describe, expect, it } from 'vitest';

import { FieldCipher } from '../src/crypto/field-cipher.js';

describe('FieldCipher', () => {
  const cipher = new FieldCipher(randomBytes(32));

  it('round-trips a value and never returns the plain text in the sealed form', () => {
    const sealed = cipher.encrypt('0123456789');
    expect(sealed).not.toContain('0123456789');
    expect(cipher.decrypt(sealed)).toBe('0123456789');
  });

  it('uses a fresh IV, so the same value seals differently each time', () => {
    expect(cipher.encrypt('0123456789')).not.toBe(cipher.encrypt('0123456789'));
  });

  it('rejects a tampered value', () => {
    const [version, iv, tag, body] = cipher.encrypt('0123456789').split('.');
    const flipped = Buffer.from(body!, 'base64url');
    flipped[0] = flipped[0]! ^ 0xff;
    expect(() => cipher.decrypt([version, iv, tag, flipped.toString('base64url')].join('.'))).toThrow();
  });

  it('refuses a key that is not 32 bytes', () => {
    expect(() => new FieldCipher(randomBytes(16))).toThrow('32-byte key');
  });
});
