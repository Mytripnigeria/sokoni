import type { Prisma } from '@prisma/client';
import type { PrismaClient } from '@prisma/client';
import type { FeeRules } from '@sokoni/domain';

/** Every platform setting the admin dashboard edits. Money settings are kobo. Day settings are whole days. */
export interface PlatformRules extends FeeRules {
  minimumProtectionFeeKobo: number;
  shipByDays: number;
  autoConfirmDays: number;
  payoutHoldDays: number;
  minimumPayoutKobo: number;
}

export const DAY_MS = 24 * 60 * 60 * 1000;

/** Used until an admin sets a rule. Basis points: 500 = 5%, 300 = 3%. */
export const DEFAULT_PLATFORM_RULES: PlatformRules = {
  buyerProtectionBps: 500,
  sellerCommissionBps: 300,
  minimumProtectionFeeKobo: 0,
  shipByDays: 2,
  autoConfirmDays: 3,
  payoutHoldDays: 0,
  minimumPayoutKobo: 100_000,
};

/** The stored key for each setting. Percentages are stored in basis points. */
export const RULE_KEYS = {
  buyerProtectionBps: 'BUYER_PROTECTION_BPS',
  sellerCommissionBps: 'SELLER_COMMISSION_BPS',
  minimumProtectionFeeKobo: 'MINIMUM_PROTECTION_FEE_KOBO',
  shipByDays: 'SHIP_BY_DAYS',
  autoConfirmDays: 'AUTO_CONFIRM_DAYS',
  payoutHoldDays: 'PAYOUT_HOLD_DAYS',
  minimumPayoutKobo: 'MINIMUM_PAYOUT_KOBO',
} as const satisfies Record<keyof PlatformRules, string>;

/**
 * Reads the latest FeeRule row per key. Each change is a new row, so the history is kept.
 * Missing keys fall back to DEFAULT_PLATFORM_RULES.
 */
export async function currentPlatformRules(prisma: Pick<PrismaClient, 'feeRule'> | Prisma.TransactionClient): Promise<PlatformRules> {
  const rows = await prisma.feeRule.findMany({ orderBy: { effectiveFrom: 'desc' } });
  const latest = new Map<string, number>();
  for (const row of rows) {
    if (!latest.has(row.key)) latest.set(row.key, row.value);
  }
  const read = <K extends keyof PlatformRules>(field: K): PlatformRules[K] =>
    (latest.get(RULE_KEYS[field]) ?? DEFAULT_PLATFORM_RULES[field]) as PlatformRules[K];
  return {
    buyerProtectionBps: read('buyerProtectionBps'),
    sellerCommissionBps: read('sellerCommissionBps'),
    minimumProtectionFeeKobo: read('minimumProtectionFeeKobo'),
    shipByDays: read('shipByDays'),
    autoConfirmDays: read('autoConfirmDays'),
    payoutHoldDays: read('payoutHoldDays'),
    minimumPayoutKobo: read('minimumPayoutKobo'),
  };
}

/** Fee rules as the quote function takes them. Kept as its own name so checkout reads clearly. */
export async function currentFeeRules(prisma: Pick<PrismaClient, 'feeRule'> | Prisma.TransactionClient): Promise<FeeRules> {
  return currentPlatformRules(prisma);
}
