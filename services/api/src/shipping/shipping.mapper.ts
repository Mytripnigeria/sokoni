import type { ParcelSize, ShippingQuote } from '@prisma/client';
import { assertKobo, type Kobo, type OrderStatus } from '@sokoni/domain';

import type { ShipbubbleShipment } from './shipbubble.types.js';

export const SHIPBUBBLE_PROVIDER = 'SHIPBUBBLE';

/** Shipbubble rate requests expire after 7 days, so a quote cannot be booked after that. */
export const QUOTE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

/** Shipbubble "Fashion wears". Set SHIPBUBBLE_CATEGORY_ID if the sandbox category list differs. */
export const PACKAGE_CATEGORY_ID = Number(process.env.SHIPBUBBLE_CATEGORY_ID ?? 98246239);

/**
 * Box size per parcel size, in cm. Sellers do not enter dimensions yet, so these are estimates
 * for a bag, a shoe box and a large box.
 */
export const PARCEL_DIMENSIONS_CM: Record<ParcelSize, { length: number; width: number; height: number }> = {
  SMALL: { length: 20, width: 15, height: 10 },
  MEDIUM: { length: 35, width: 25, height: 15 },
  LARGE: { length: 50, width: 40, height: 30 },
};

/** The stored quote needs only these fields to book the courier later. Stored in ShippingQuote.providerPayload. */
export type QuotePayload = {
  requestToken: string;
  serviceCode: string;
  courierId: string;
};

export interface ShippingOption {
  quoteId: string;
  provider: typeof SHIPBUBBLE_PROVIDER;
  courierId: string;
  courierName: string;
  /** What the buyer pays for delivery, in kobo. */
  feeKobo: number;
  etaText: string | null;
  expiresAt: string;
}

/** Returned right after the courier is booked. Shipbubble may not list the shipment for a moment yet. */
export interface SentShipment {
  orderId: string;
  providerShipmentId: string;
  status: string;
  trackingUrl: string | null;
  shippingFeeKobo: number;
}

export interface ShipmentDetails {
  orderId: string;
  status: string;
  trackingCode: string | null;
  trackingUrl: string | null;
  waybillUrl: string | null;
  courier: { name: string | null; phone: string | null } | null;
  shipFrom: { name: string; address: string };
  shipTo: { name: string; address: string };
  createdAt: string | null;
}

export interface ShipmentTracking {
  orderId: string;
  status: string;
  trackingCode: string | null;
  trackingUrl: string | null;
  statusHistory: { status: string; at: string | null }[];
  courierEvents: { location: string | null; message: string; at: string | null }[];
}

/** Shipbubble returns naira as a decimal. Money is stored as integer kobo. */
export function nairaToKobo(naira: number): Kobo {
  return assertKobo(Math.round(naira * 100), 'shipping fee');
}

export function formatAddressLine(address: {
  street: string;
  landmark?: string | null;
  lga: string;
  city: string;
  state: string;
}): string {
  return [address.street, address.landmark, address.lga, address.city, address.state, 'Nigeria']
    .filter(Boolean)
    .join(', ');
}

export function parcelFor(listing: { weightGrams: number; parcelSize: ParcelSize }) {
  return {
    weightKg: listing.weightGrams / 1000,
    dimensionsCm: PARCEL_DIMENSIONS_CM[listing.parcelSize],
  };
}

/** Shipbubble reads the pickup date in Lagos time. `en-CA` formats dates as yyyy-mm-dd. */
export function pickupDateInLagos(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos' }).format(now);
}

export function toIsoOrNull(value: string | null | undefined): string | null {
  if (!value) return null;
  const time = Date.parse(value);
  return Number.isNaN(time) ? null : new Date(time).toISOString();
}

export function isQuotePayload(value: unknown): value is QuotePayload {
  if (typeof value !== 'object' || value === null) return false;
  const payload = value as Record<string, unknown>;
  return (
    typeof payload.requestToken === 'string' &&
    typeof payload.serviceCode === 'string' &&
    typeof payload.courierId === 'string'
  );
}

export function toShippingOption(quote: ShippingQuote): ShippingOption {
  return {
    quoteId: quote.id,
    provider: SHIPBUBBLE_PROVIDER,
    courierId: quote.courierId,
    courierName: quote.courierName,
    feeKobo: Number(quote.feeKobo),
    etaText: quote.etaText,
    expiresAt: quote.expiresAt.toISOString(),
  };
}

export function toShipmentDetails(orderId: string, record: ShipbubbleShipment): ShipmentDetails {
  return {
    orderId,
    status: record.status,
    trackingCode: record.courier?.tracking_code ?? null,
    trackingUrl: record.tracking_url,
    waybillUrl: record.waybill_document,
    courier: record.courier ? { name: record.courier.name, phone: record.courier.phone } : null,
    shipFrom: { name: record.ship_from.name, address: record.ship_from.address },
    shipTo: { name: record.ship_to.name, address: record.ship_to.address },
    createdAt: toIsoOrNull(record.date),
  };
}

export function toShipmentTracking(orderId: string, record: ShipbubbleShipment): ShipmentTracking {
  return {
    orderId,
    status: record.status,
    trackingCode: record.courier?.tracking_code ?? null,
    trackingUrl: record.tracking_url,
    statusHistory: record.package_status.map((step) => ({
      status: step.status,
      at: toIsoOrNull(step.datetime),
    })),
    courierEvents: record.events.map((event) => ({
      location: event.location,
      message: event.message,
      at: toIsoOrNull(event.captured),
    })),
  };
}

/**
 * Maps a Shipbubble shipment status to the order status it implies. Returns null when the provider status says nothing
 * we act on. The provider vocabulary here is an assumption to confirm against the sandbox.
 */
export function orderStatusForShipment(providerStatus: string): OrderStatus | null {
  const status = providerStatus.trim().toLowerCase().replace(/[\s_]+/g, '-');
  if (['picked-up', 'in-transit', 'transit', 'shipped'].includes(status)) return 'IN_TRANSIT';
  if (status === 'out-for-delivery') return 'OUT_FOR_DELIVERY';
  if (status === 'delivered') return 'DELIVERED';
  if (['failed', 'delivery-failed', 'unsuccessful'].includes(status)) return 'DELIVERY_FAILED';
  return null;
}
