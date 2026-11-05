import { afterEach, describe, expect, it, vi } from 'vitest';

import { FlutterwaveClient } from '../src/payments/flutterwave.client.js';
import {
  PaymentProviderRejectedError,
  PaymentProviderUnavailableError,
} from '../src/payments/payment.gateway.js';

const BASE = 'https://api.flutterwave.com/v3';
const client = new FlutterwaveClient({ secretKey: 'FLWSECK_TEST-abc', baseUrl: BASE });

afterEach(() => {
  vi.unstubAllGlobals();
});

function stubFetch(response: Response | (() => never)) {
  const fetchMock = vi.fn(async () => (typeof response === 'function' ? response() : response.clone()));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

describe('FlutterwaveClient', () => {
  it('sends the charge in naira with the secret key, and returns the hosted link', async () => {
    const fetchMock = stubFetch(Response.json({ status: 'success', data: { link: 'https://checkout.example/abc' } }));

    const result = await client.initializeCharge({
      txRef: 'SKN-1',
      amountKobo: 18_735_000,
      email: 'buyer@example.com',
      name: 'Buyer',
      phone: '+2348035550142',
      redirectUrl: 'https://sokoni.app/done',
      description: 'Order 1',
    });

    expect(result.link).toBe('https://checkout.example/abc');
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(`${BASE}/payments`);
    expect(new Headers(init.headers).get('Authorization')).toBe('Bearer FLWSECK_TEST-abc');
    const body = JSON.parse(init.body as string);
    expect(body.amount).toBe(187_350);
    expect(body.tx_ref).toBe('SKN-1');
  });

  it('turns a verified charge into kobo for the ledger', async () => {
    stubFetch(Response.json({ status: 'success', data: { id: 77, tx_ref: 'SKN-1', status: 'successful', amount: 1500.5, currency: 'NGN' } }));

    const charge = await client.verifyCharge('77');
    expect(charge).toEqual({ providerTxId: '77', txRef: 'SKN-1', status: 'successful', amountKobo: 150_050, currency: 'NGN' });
  });

  it('classifies a 4xx as rejected, so the caller does not retry it', async () => {
    stubFetch(Response.json({ status: 'error', message: 'Invalid account number' }, { status: 400 }));
    await expect(client.resolveAccount('0000', '058')).rejects.toBeInstanceOf(PaymentProviderRejectedError);
  });

  it('classifies a 5xx or a network failure as unavailable, so the outcome is treated as unknown', async () => {
    stubFetch(Response.json({ status: 'error', message: 'boom' }, { status: 502 }));
    await expect(client.listBanks()).rejects.toBeInstanceOf(PaymentProviderUnavailableError);

    stubFetch(() => {
      throw new TypeError('fetch failed');
    });
    await expect(client.createTransfer({
      reference: 'PO-1',
      amountKobo: 100_000,
      bankCode: '058',
      accountNumber: '0123456789',
      accountName: 'A',
      narration: 'n',
    })).rejects.toBeInstanceOf(PaymentProviderUnavailableError);
  });
});
