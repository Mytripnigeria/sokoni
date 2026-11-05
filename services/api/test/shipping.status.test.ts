import { describe, expect, it } from 'vitest';

import { orderStatusForShipment } from '../src/shipping/shipping.mapper.js';

describe('orderStatusForShipment', () => {
  it('maps the courier statuses that move an order forward', () => {
    expect(orderStatusForShipment('picked-up')).toBe('IN_TRANSIT');
    expect(orderStatusForShipment('In Transit')).toBe('IN_TRANSIT');
    expect(orderStatusForShipment('out_for_delivery')).toBe('OUT_FOR_DELIVERY');
    expect(orderStatusForShipment('delivered')).toBe('DELIVERED');
    expect(orderStatusForShipment('failed')).toBe('DELIVERY_FAILED');
  });

  it('ignores statuses that say nothing about the order', () => {
    expect(orderStatusForShipment('pending')).toBeNull();
    expect(orderStatusForShipment('confirmed')).toBeNull();
  });
});
