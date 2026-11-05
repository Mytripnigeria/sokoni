import 'reflect-metadata';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { ShipbubbleClient, ShipbubbleError } from '../src/shipping/shipbubble.client.js';

const BASE_URL = 'https://api.shipbubble.com/v1';

function clientWith(apiKey: string | undefined) {
  return new ShipbubbleClient({ apiKey, baseUrl: BASE_URL });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('ShipbubbleClient', () => {
  it('sends the bearer key to the list endpoint and returns the results', async () => {
    const fetchMock = vi.fn(async () =>
      Response.json({ status: 'success', message: 'ok', data: { results: [{ order_id: 'SB-1' }] } }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const shipments = await clientWith('sb_sandbox_key').getShipments(['SB-1']);

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(`${BASE_URL}/shipping/labels/list/SB-1`);
    expect(init.method).toBe('GET');
    expect(new Headers(init.headers).get('Authorization')).toBe('Bearer sb_sandbox_key');
    expect(shipments).toEqual([{ order_id: 'SB-1' }]);
  });

  it('throws ShipbubbleError with the provider message and status on a failed response', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        Response.json({ status: 'failed', message: 'Invalid address', errors: { address: ['required'] } }, { status: 422 }),
      ),
    );

    const call = clientWith('sb_sandbox_key').validateAddress({
      name: 'Ada',
      email: 'ada@example.com',
      phone: '0800',
      address: '',
    });

    await expect(call).rejects.toBeInstanceOf(ShipbubbleError);
    await expect(call).rejects.toMatchObject({
      message: 'Invalid address',
      httpStatus: 422,
      details: { address: ['required'] },
    });
  });

  it('fails before calling the network when the key is missing', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    await expect(clientWith(undefined).cancelLabel('SB-1')).rejects.toThrow('SHIPBUBBLE_API_KEY is not set');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
