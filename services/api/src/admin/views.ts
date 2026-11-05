import type { Prisma } from '@prisma/client';

/** The shapes the dashboard reads. Money is kobo. Dates are ISO strings. Keep these in step with apps/admin/src/types.ts. */

export interface AdminOrder {
  id: string;
  listingId: string;
  listingTitle: string;
  buyerName: string;
  sellerName: string;
  status: string;
  itemPriceKobo: number;
  deliveryFeeKobo: number;
  buyerProtectionFeeKobo: number;
  buyerTotalKobo: number;
  sellerCommissionKobo: number;
  sellerEarningsKobo: number;
  courier: string;
  trackingCode: string | null;
  city: string;
  createdAt: string;
  shipByAt: string | null;
}

export const orderInclude = {
  listing: true,
  buyer: true,
  seller: true,
  shipment: true,
  shippingQuote: true,
  deliveryAddress: true,
} satisfies Prisma.OrderInclude;

export type OrderRecord = Prisma.OrderGetPayload<{ include: typeof orderInclude }>;

export function displayName(user: { fullName: string | null; email: string | null }): string {
  return user.fullName ?? user.email ?? 'Sokoni user';
}

export function toAdminOrder(order: OrderRecord): AdminOrder {
  return {
    id: order.id,
    listingId: order.listingId,
    listingTitle: order.listing.title,
    buyerName: displayName(order.buyer),
    sellerName: displayName(order.seller),
    status: order.status,
    itemPriceKobo: Number(order.itemPriceKobo),
    deliveryFeeKobo: Number(order.deliveryFeeKobo),
    buyerProtectionFeeKobo: Number(order.buyerProtectionFeeKobo),
    buyerTotalKobo: Number(order.buyerTotalKobo),
    sellerCommissionKobo: Number(order.sellerCommissionKobo),
    sellerEarningsKobo: Number(order.sellerEarningsKobo),
    courier: order.shippingQuote?.courierName ?? 'Not chosen yet',
    trackingCode: order.shipment?.trackingCode ?? null,
    city: order.deliveryAddress?.city ?? '',
    createdAt: order.createdAt.toISOString(),
    shipByAt: order.shipByAt?.toISOString() ?? null,
  };
}

/** Parses `?status=PAID,IN_TRANSIT` into a list. Empty or missing gives undefined, meaning no filter. */
export function csv(value: string | undefined): string[] | undefined {
  const items = value?.split(',').map((item) => item.trim()).filter(Boolean);
  return items && items.length > 0 ? items : undefined;
}

/** Start of the Lagos calendar day containing `at`. Nigeria has no daylight saving, so a fixed offset is exact. */
const LAGOS_OFFSET_MS = 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export function startOfLagosDay(at: Date): Date {
  return new Date(Math.floor((at.getTime() + LAGOS_OFFSET_MS) / DAY_MS) * DAY_MS - LAGOS_OFFSET_MS);
}

export function lagosDayLabel(at: Date): string {
  return new Date(at.getTime() + LAGOS_OFFSET_MS).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
}

export const DAY = DAY_MS;
