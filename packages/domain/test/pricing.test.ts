import { describe, expect, it } from 'vitest';
import { applyBps, assertKobo, quoteOrder, type FeeRules } from '../src/index.js';

const rules: FeeRules = { buyerProtectionBps: 500, sellerCommissionBps: 1000 };

describe('applyBps', () => {
  it('rounds fees down to whole kobo', () => {
    // 5% of 1,001 kobo is 50.05 kobo, which must floor to 50
    expect(applyBps(1001, 500)).toBe(50);
  });

  it('returns zero for zero bps', () => {
    expect(applyBps(50_000, 0)).toBe(0);
  });

  it('rejects out-of-range bps', () => {
    expect(() => applyBps(1000, -1)).toThrow(RangeError);
    expect(() => applyBps(1000, 10_001)).toThrow(RangeError);
    expect(() => applyBps(1000, 1.5)).toThrow(RangeError);
  });

  it('rejects non-integer money', () => {
    expect(() => assertKobo(10.5)).toThrow(RangeError);
    expect(() => assertKobo(Number.MAX_SAFE_INTEGER + 1)).toThrow(RangeError);
  });
});

describe('quoteOrder', () => {
  it('splits a 1,000,000 kobo item with 3,000 kobo delivery', () => {
    const quote = quoteOrder(1_000_000, 300_000, rules);

    expect(quote.buyerProtectionFee).toBe(50_000);
    expect(quote.buyerTotal).toBe(1_000_000 + 50_000 + 300_000);
    expect(quote.sellerCommission).toBe(100_000);
    expect(quote.sellerEarnings).toBe(900_000);
  });

  it('keeps delivery out of the seller commission base', () => {
    const withDelivery = quoteOrder(200_000, 150_000, rules);
    const withoutDelivery = quoteOrder(200_000, 0, rules);

    expect(withDelivery.sellerCommission).toBe(withoutDelivery.sellerCommission);
    expect(withDelivery.sellerEarnings).toBe(withoutDelivery.sellerEarnings);
  });

  it('rejects zero-priced items and negative delivery fees', () => {
    expect(() => quoteOrder(0, 0, rules)).toThrow(RangeError);
    expect(() => quoteOrder(1000, -1, rules)).toThrow(RangeError);
  });
});
