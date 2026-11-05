import { describe, expect, it } from 'vitest';

import { loadConfig } from '../src/config/config.js';
import { createPaymentGateway } from '../src/payments/payment-gateway.module.js';
import { FlutterwaveClient } from '../src/payments/flutterwave.client.js';
import { MockPaymentGateway } from '../src/payments/mock-payment.gateway.js';
import { PaymentProviderRejectedError } from '../src/payments/payment.gateway.js';
import { UnconfiguredPaymentGateway } from '../src/payments/unconfigured-payment.gateway.js';

const base = {
  DATABASE_URL: 'postgresql://localhost/sokoni',
  JWT_SECRET: 'a-secret-that-is-definitely-long-enough-123',
  PAYOUT_ENCRYPTION_KEY: Buffer.alloc(32, 1).toString('base64'),
};

describe('createPaymentGateway', () => {
  it('uses Flutterwave when the secret key is set', () => {
    const gateway = createPaymentGateway(loadConfig({ ...base, NODE_ENV: 'production', FLW_SECRET_KEY: 'FLWSECK-live' }));
    expect(gateway).toBeInstanceOf(FlutterwaveClient);
  });

  it('starts without a key and refuses payments until one is added', async () => {
    const gateway = createPaymentGateway(loadConfig({ ...base, NODE_ENV: 'production' }));
    expect(gateway).toBeInstanceOf(UnconfiguredPaymentGateway);

    const refusal = gateway.createTransfer({
      reference: 'PO-1',
      amountKobo: 100,
      bankCode: '058',
      accountNumber: '0123456789',
      accountName: 'Seller',
      narration: 'Payout',
    });
    await expect(refusal).rejects.toBeInstanceOf(PaymentProviderRejectedError);
    await expect(refusal).rejects.toThrow('FLW_SECRET_KEY');
  });

  it('uses the mock under DEV_MOCKS', () => {
    const gateway = createPaymentGateway(loadConfig({ ...base, NODE_ENV: 'development', DEV_MOCKS: 'true' }));
    expect(gateway).toBeInstanceOf(MockPaymentGateway);
  });
});
