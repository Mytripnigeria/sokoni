import { describe, expect, it } from 'vitest';
import {
  InvalidOrderTransitionError,
  ORDER_STATUSES,
  canTransitionOrder,
  isTerminalOrderStatus,
  transitionOrder,
} from '../src/index.js';

describe('order state machine', () => {
  it('follows the happy path from payment to completion', () => {
    const path = [
      'PENDING_PAYMENT',
      'PAID',
      'AWAITING_SHIPMENT',
      'LABEL_CREATED',
      'IN_TRANSIT',
      'DELIVERED',
      'COMPLETED',
    ] as const;

    for (let i = 0; i < path.length - 1; i++) {
      expect(transitionOrder(path[i], path[i + 1])).toBe(path[i + 1]);
    }
  });

  it('allows a failed delivery to be retried', () => {
    expect(canTransitionOrder('DELIVERY_FAILED', 'IN_TRANSIT')).toBe(true);
  });

  it('rejects skipping steps', () => {
    expect(() => transitionOrder('PENDING_PAYMENT', 'DELIVERED')).toThrow(
      InvalidOrderTransitionError,
    );
    expect(() => transitionOrder('PAID', 'COMPLETED')).toThrow(InvalidOrderTransitionError);
  });

  it('never allows a completed order to be refunded', () => {
    expect(() => transitionOrder('COMPLETED', 'REFUNDED')).toThrow(InvalidOrderTransitionError);
  });

  it('treats completed, cancelled and refunded as terminal', () => {
    for (const status of ['COMPLETED', 'CANCELLED', 'REFUNDED'] as const) {
      expect(isTerminalOrderStatus(status)).toBe(true);
    }
    expect(isTerminalOrderStatus('DELIVERED')).toBe(false);
  });

  it('has a transition entry for every status', () => {
    // Guards against adding a status without deciding its transitions.
    for (const status of ORDER_STATUSES) {
      expect(typeof canTransitionOrder(status, status)).toBe('boolean');
    }
  });
});
