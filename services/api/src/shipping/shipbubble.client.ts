import type {
  ShipbubbleAddress,
  ShipbubbleAddressRequest,
  ShipbubbleEnvelope,
  ShipbubbleLabelData,
  ShipbubbleLabelRequest,
  ShipbubbleRateRequest,
  ShipbubbleRatesData,
  ShipbubbleShipment,
  ShipbubbleShipmentsData,
} from './shipbubble.types.js';
import { ShippingGateway } from './shipping.gateway.js';

export interface ShipbubbleOptions {
  apiKey: string | undefined;
  baseUrl: string;
}

/** Shipbubble rejected the request or could not be reached. `details` holds the provider's `errors` field. */
export class ShipbubbleError extends Error {
  constructor(
    message: string,
    readonly httpStatus: number,
    readonly details: unknown,
  ) {
    super(message);
    this.name = 'ShipbubbleError';
  }
}

const REQUEST_TIMEOUT_MS = 15_000;

/** Thin wrapper over the Shipbubble REST API. Maps each call to its endpoint and unwraps the envelope. */
export class ShipbubbleClient extends ShippingGateway {
  constructor(private readonly options: ShipbubbleOptions) {
    super();
  }

  override validateAddress(body: ShipbubbleAddressRequest): Promise<ShipbubbleAddress> {
    return this.data('POST', '/shipping/address/validate', body);
  }

  override fetchRates(body: ShipbubbleRateRequest): Promise<ShipbubbleRatesData> {
    return this.data('POST', '/shipping/fetch_rates', body);
  }

  override createLabel(body: ShipbubbleLabelRequest): Promise<ShipbubbleLabelData> {
    return this.data('POST', '/shipping/labels', body);
  }

  override async cancelLabel(orderId: string): Promise<void> {
    await this.send('POST', `/shipping/labels/cancel/${encodeURIComponent(orderId)}`);
  }

  /** Up to 50 order ids per call, as documented by Shipbubble. */
  override async getShipments(orderIds: string[]): Promise<ShipbubbleShipment[]> {
    const ids = orderIds.map((id) => encodeURIComponent(id)).join(',');
    const data = await this.data<ShipbubbleShipmentsData>('GET', `/shipping/labels/list/${ids}`);
    return data.results;
  }

  private async data<T>(method: 'GET' | 'POST', path: string, body?: unknown): Promise<T> {
    const envelope = await this.send<T>(method, path, body);
    if (envelope.data === undefined) {
      throw new ShipbubbleError(`Shipbubble returned no data for ${path}`, 502, envelope);
    }
    return envelope.data;
  }

  private async send<T>(method: 'GET' | 'POST', path: string, body?: unknown): Promise<ShipbubbleEnvelope<T>> {
    const { apiKey, baseUrl } = this.options;
    if (!apiKey) {
      throw new Error('SHIPBUBBLE_API_KEY is not set');
    }

    const response = await fetch(`${baseUrl}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${apiKey}`,
        Accept: 'application/json',
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    const envelope = (await response.json().catch(() => null)) as ShipbubbleEnvelope<T> | null;
    if (!response.ok || envelope?.status !== 'success') {
      throw new ShipbubbleError(
        envelope?.message ?? `Shipbubble responded with HTTP ${response.status}`,
        response.status,
        envelope?.errors ?? envelope,
      );
    }
    return envelope;
  }
}
