import type { Order } from '@prisma/client';
import type { OrderQuote } from '@sokoni/domain';

/** Rebuilds the quote snapshot stored on the order. Settlement uses this, never fresh prices. */
export function quoteFromOrder(order: Pick<Order, 'itemPriceKobo' | 'deliveryFeeKobo' | 'buyerProtectionFeeKobo' | 'buyerTotalKobo' | 'sellerCommissionKobo' | 'sellerEarningsKobo'>): OrderQuote {
  return {
    itemPrice: Number(order.itemPriceKobo),
    deliveryFee: Number(order.deliveryFeeKobo),
    buyerProtectionFee: Number(order.buyerProtectionFeeKobo),
    buyerTotal: Number(order.buyerTotalKobo),
    sellerCommission: Number(order.sellerCommissionKobo),
    sellerEarnings: Number(order.sellerEarningsKobo),
  };
}
