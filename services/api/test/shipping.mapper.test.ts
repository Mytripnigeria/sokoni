import { describe, expect, it } from 'vitest';

import type { ShipbubbleShipment } from '../src/shipping/shipbubble.types.js';
import {
  PARCEL_DIMENSIONS_CM,
  formatAddressLine,
  isQuotePayload,
  nairaToKobo,
  parcelFor,
  pickupDateInLagos,
  toIsoOrNull,
  toShipmentTracking,
} from '../src/shipping/shipping.mapper.js';

describe('nairaToKobo', () => {
  it('converts whole and decimal naira to integer kobo', () => {
    expect(nairaToKobo(4500)).toBe(450_000);
    expect(nairaToKobo(9800.5)).toBe(980_050);
    expect(nairaToKobo(0)).toBe(0);
  });

  it('rejects values that are not finite', () => {
    expect(() => nairaToKobo(Number.NaN)).toThrow(RangeError);
  });
});

describe('formatAddressLine', () => {
  it('joins the parts and skips an empty landmark', () => {
    expect(
      formatAddressLine({ street: '12 Allen Ave', landmark: null, lga: 'Ikeja', city: 'Ikeja', state: 'Lagos' }),
    ).toBe('12 Allen Ave, Ikeja, Ikeja, Lagos, Nigeria');
  });
});

describe('parcelFor', () => {
  it('converts grams to kilograms and picks the box for the parcel size', () => {
    const parcel = parcelFor({ weightGrams: 2500, parcelSize: 'MEDIUM' });
    expect(parcel.weightKg).toBe(2.5);
    expect(parcel.dimensionsCm).toEqual(PARCEL_DIMENSIONS_CM.MEDIUM);
  });
});

describe('pickupDateInLagos', () => {
  it('uses the Lagos calendar day, not UTC', () => {
    // 23:30 UTC on 1 Nov is already 2 Nov in Lagos (UTC+1).
    expect(pickupDateInLagos(new Date('2026-11-01T23:30:00Z'))).toBe('2026-11-02');
  });
});

describe('toIsoOrNull', () => {
  it('returns ISO text for a valid date and null for missing or invalid input', () => {
    expect(toIsoOrNull('2026-11-01T10:00:00Z')).toBe('2026-11-01T10:00:00.000Z');
    expect(toIsoOrNull(null)).toBeNull();
    expect(toIsoOrNull('not a date')).toBeNull();
  });
});

describe('isQuotePayload', () => {
  it('accepts a payload with all three string fields', () => {
    expect(isQuotePayload({ requestToken: 'rt', serviceCode: 'sc', courierId: '7' })).toBe(true);
  });

  it('rejects missing fields and non-objects', () => {
    expect(isQuotePayload({ requestToken: 'rt', serviceCode: 'sc' })).toBe(false);
    expect(isQuotePayload(null)).toBe(false);
    expect(isQuotePayload('rt')).toBe(false);
  });
});

describe('toShipmentTracking', () => {
  it('maps history and courier events and keeps the tracking code', () => {
    const record: ShipbubbleShipment = {
      order_id: 'SB-1',
      status: 'in_transit',
      tracking_url: 'https://track.example/SB-1',
      date: '2026-11-01T08:00:00Z',
      courier: { name: 'Kwik', email: null, phone: null, tracking_code: 'KW123' },
      ship_from: { name: 'Seller', phone: '0800', email: 's@example.com', address: 'Ikeja' },
      ship_to: { name: 'Buyer', phone: '0801', email: 'b@example.com', address: 'Yaba' },
      package_status: [{ status: 'picked_up', datetime: '2026-11-01T09:00:00Z' }],
      events: [{ location: 'Ikeja hub', message: 'Scanned', captured: 'not a date' }],
      waybill_document: null,
    };

    const tracking = toShipmentTracking('order_1', record);

    expect(tracking.trackingCode).toBe('KW123');
    expect(tracking.statusHistory).toEqual([{ status: 'picked_up', at: '2026-11-01T09:00:00.000Z' }]);
    expect(tracking.courierEvents).toEqual([{ location: 'Ikeja hub', message: 'Scanned', at: null }]);
  });
});
