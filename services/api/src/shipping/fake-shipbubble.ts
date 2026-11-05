import { randomUUID } from 'node:crypto';

import type {
  ShipbubbleAddress,
  ShipbubbleAddressRequest,
  ShipbubbleCourierRate,
  ShipbubbleLabelData,
  ShipbubbleLabelRequest,
  ShipbubbleRateRequest,
  ShipbubbleRatesData,
  ShipbubbleShipment,
} from './shipbubble.types.js';
import { ShippingGateway } from './shipping.gateway.js';

const COURIERS: ShipbubbleCourierRate[] = [
  { courier_id: 'gig', courier_name: 'GIG Logistics', service_code: 'gig-std', service_type: 'dropoff', total: 4500, rate_card_amount: 4500, currency: 'NGN', delivery_eta: '1–2 days' },
  { courier_id: 'topship', courier_name: 'Topship', service_code: 'topship-std', service_type: 'dropoff', total: 6200, rate_card_amount: 6200, currency: 'NGN', delivery_eta: '2–3 days' },
  { courier_id: 'dhl', courier_name: 'DHL Express', service_code: 'dhl-exp', service_type: 'dropoff', total: 9800, rate_card_amount: 9800, currency: 'NGN', delivery_eta: 'Tomorrow' },
];

/**
 * In-process stand-in for Shipbubble, used when DEV_MOCKS=true. Returns the same couriers and prices as the design,
 * and lets a developer move a shipment through its statuses (see DevController).
 */
export class FakeShipbubble extends ShippingGateway {
  private readonly shipments = new Map<string, { status: string; trackingCode: string; courier: string }>();

  override async validateAddress(body: ShipbubbleAddressRequest): Promise<ShipbubbleAddress> {
    return { address_code: 100_000 + (body.address.length % 900), formatted_address: body.address };
  }

  override async fetchRates(_body: ShipbubbleRateRequest): Promise<ShipbubbleRatesData> {
    return { request_token: `fake-rates-${randomUUID()}`, couriers: COURIERS };
  }

  override async createLabel(body: ShipbubbleLabelRequest): Promise<ShipbubbleLabelData> {
    const courier = COURIERS.find((c) => c.courier_id === body.courier_id);
    const orderId = `FAKE-${randomUUID().slice(0, 8).toUpperCase()}`;
    this.shipments.set(orderId, { status: 'pending', trackingCode: `TRK-${orderId}`, courier: courier?.courier_name ?? 'Courier' });
    return {
      order_id: orderId,
      status: 'pending',
      payment: { shipping_fee: courier?.total ?? 0, currency: 'NGN' },
      tracking_url: `https://example.test/track/${orderId}`,
      date: new Date().toISOString(),
    };
  }

  override async cancelLabel(orderId: string): Promise<void> {
    this.shipments.delete(orderId);
  }

  override async getShipments(orderIds: string[]): Promise<ShipbubbleShipment[]> {
    return orderIds.flatMap((orderId) => {
      const record = this.shipments.get(orderId);
      if (!record) return [];
      return [
        {
          order_id: orderId,
          status: record.status,
          tracking_url: `https://example.test/track/${orderId}`,
          date: new Date().toISOString(),
          courier: { name: record.courier, email: null, phone: null, tracking_code: record.trackingCode },
          ship_from: { name: 'Seller', phone: '', email: '', address: '' },
          ship_to: { name: 'Buyer', phone: '', email: '', address: '' },
          package_status: [],
          events: [],
          waybill_document: null,
        },
      ];
    });
  }

  /** Dev only: moves a fake shipment to another provider status, such as `in-transit` or `delivered`. */
  setStatus(orderId: string, status: string): boolean {
    const record = this.shipments.get(orderId);
    if (!record) return false;
    record.status = status;
    return true;
  }
}
