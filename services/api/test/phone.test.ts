import { describe, expect, it } from 'vitest';

import { normalisePhone } from '../src/users/phone.js';

describe('normalisePhone', () => {
  it('turns the common Nigerian formats into +234', () => {
    expect(normalisePhone('0803 555 0142')).toBe('+2348035550142');
    expect(normalisePhone('+234 803 555 0142')).toBe('+2348035550142');
    expect(normalisePhone('2348035550142')).toBe('+2348035550142');
    expect(normalisePhone('(080) 3555-0142')).toBe('+2348035550142');
  });

  it('returns null for anything that is not a Nigerian mobile number', () => {
    expect(normalisePhone('12345')).toBeNull();
    expect(normalisePhone('+44 20 7946 0958')).toBeNull();
    expect(normalisePhone('')).toBeNull();
  });
});
