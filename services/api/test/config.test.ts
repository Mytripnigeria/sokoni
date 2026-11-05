import { describe, expect, it } from 'vitest';

import { loadConfig } from '../src/config/config.js';

const base = {
  DATABASE_URL: 'postgresql://localhost/sokoni',
  JWT_SECRET: 'a-secret-that-is-definitely-long-enough-123',
  PAYOUT_ENCRYPTION_KEY: Buffer.alloc(32, 1).toString('base64'),
};

describe('loadConfig', () => {
  it('reads a production-shaped environment', () => {
    const config = loadConfig({ ...base, NODE_ENV: 'production' });
    expect(config.devMocks).toBe(false);
    expect(config.payoutEncryptionKey.length).toBe(32);
  });

  it('refuses DEV_MOCKS in production', () => {
    expect(() => loadConfig({ ...base, NODE_ENV: 'production', DEV_MOCKS: 'true' })).toThrow('cannot be enabled');
  });

  it('mocks payments and shipping together with DEV_MOCKS, and each one can be turned back on alone', () => {
    const dev = loadConfig({ ...base, DEV_MOCKS: 'true' });
    expect([dev.mockPayments, dev.mockShipping]).toEqual([true, true]);
    const realShipping = loadConfig({ ...base, DEV_MOCKS: 'true', MOCK_SHIPPING: 'false' });
    expect([realShipping.mockPayments, realShipping.mockShipping]).toEqual([true, false]);
    const realPayments = loadConfig({ ...base, MOCK_PAYMENTS: 'false' });
    expect([realPayments.mockPayments, realPayments.mockShipping]).toEqual([false, false]);
  });

  it('refuses a short JWT secret in production', () => {
    expect(() => loadConfig({ ...base, NODE_ENV: 'production', JWT_SECRET: 'short' })).toThrow('at least 32');
  });

  it('requires a database url and a payout key outside dev mocks', () => {
    expect(() => loadConfig({ ...base, DATABASE_URL: '' })).toThrow('DATABASE_URL is required');
    expect(() => loadConfig({ ...base, PAYOUT_ENCRYPTION_KEY: undefined })).toThrow('PAYOUT_ENCRYPTION_KEY is required');
  });

  it('rejects a payout key of the wrong length', () => {
    expect(() => loadConfig({ ...base, PAYOUT_ENCRYPTION_KEY: Buffer.alloc(16).toString('base64') })).toThrow(
      'exactly 32 bytes',
    );
  });

  it('lets dev mocks run with only a database url', () => {
    const config = loadConfig({ DATABASE_URL: 'postgresql://localhost/sokoni', DEV_MOCKS: 'true' });
    expect(config.devMocks).toBe(true);
    expect(config.jobsEnabled).toBe(true);
  });
});
