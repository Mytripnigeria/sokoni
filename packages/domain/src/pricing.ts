import { applyBps, assertKobo, assertPositiveKobo, type Kobo } from './money.js';

export interface FeeRules {
  /** Fee charged to the buyer on top of the item price, in basis points of the item price. */
  buyerProtectionBps: number;
  /** Commission taken from the seller when the order completes, in basis points of the item price. */
  sellerCommissionBps: number;
  /** Lowest buyer protection fee, in kobo. Small orders still pay at least this. Defaults to none. */
  minimumProtectionFeeKobo?: number;
}

export interface OrderQuote {
  itemPrice: Kobo;
  deliveryFee: Kobo;
  buyerProtectionFee: Kobo;
  /** What the buyer pays in total: item + buyer protection + delivery. */
  buyerTotal: Kobo;
  sellerCommission: Kobo;
  /** What the seller receives for the item once the order completes. */
  sellerEarnings: Kobo;
}

/**
 * Splits an order into the amounts every later step relies on.
 * The same function must be used at checkout and at settlement so the numbers never drift.
 */
export function quoteOrder(
  itemPrice: Kobo,
  deliveryFee: Kobo,
  rules: FeeRules,
): OrderQuote {
  assertPositiveKobo(itemPrice, 'itemPrice');
  assertKobo(deliveryFee, 'deliveryFee');
  if (deliveryFee < 0) {
    throw new RangeError(`deliveryFee cannot be negative, got ${deliveryFee}`);
  }

  const buyerProtectionFee = Math.max(
    applyBps(itemPrice, rules.buyerProtectionBps),
    rules.minimumProtectionFeeKobo ?? 0,
  );
  const sellerCommission = applyBps(itemPrice, rules.sellerCommissionBps);

  return {
    itemPrice,
    deliveryFee,
    buyerProtectionFee,
    buyerTotal: itemPrice + buyerProtectionFee + deliveryFee,
    sellerCommission,
    sellerEarnings: itemPrice - sellerCommission,
  };
}
