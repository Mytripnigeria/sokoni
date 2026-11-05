import type { NotificationAudience, Prisma } from '@prisma/client';

/** Who a message reaches. Used both to count the audience when a message is written and to send it. */
export function audienceWhere(audience: NotificationAudience): Prisma.UserWhereInput {
  switch (audience) {
    case 'ALL_BUYERS':
      return { status: 'ACTIVE' };
    case 'ALL_SELLERS':
      return { status: 'ACTIVE', sellerProfile: { isNot: null } };
    case 'LAGOS_CUSTOMERS':
      return { status: 'ACTIVE', addresses: { some: { state: { equals: 'Lagos', mode: 'insensitive' } } } };
    case 'UNVERIFIED_SELLERS':
      return { status: 'ACTIVE', sellerProfile: { is: { verified: false } } };
    case 'PAYOUT_RECIPIENTS':
      return { status: 'ACTIVE', payouts: { some: {} } };
  }
}
