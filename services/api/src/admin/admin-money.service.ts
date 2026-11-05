import { pageArgs, pageOf, type Page } from './paging.js';
import type { Prisma } from '@prisma/client';
import { Injectable } from '@nestjs/common';

import { PayoutsService } from '../payouts/payouts.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { DEFAULT_PLATFORM_RULES, RULE_KEYS, currentPlatformRules, type PlatformRules } from '../orders/fee-rules.js';
import { recordAudit } from './audit.js';
import type { AdminListQuery, FeeSettingsDto, RejectPayoutDto } from './admin.dto.js';
import { csv, displayName } from './views.js';

export interface AdminPayout {
  id: string;
  reference: string;
  sellerName: string;
  bankName: string;
  accountLast4: string;
  amountKobo: number;
  status: string;
  requestedAt: string;
  failureReason: string | null;
}

export interface FeeSettingsView {
  sellerCommissionPercent: number;
  buyerProtectionPercent: number;
  minimumProtectionFeeKobo: number;
  shipByDays: number;
  autoConfirmDays: number;
  payoutHoldDays: number;
  minimumPayoutKobo: number;
}

export interface FeeChangeView {
  id: string;
  effectiveFrom: string;
  commissionPercent: number;
  protectionPercent: number;
  changedBy: string;
}

type Actor = { id: string };

@Injectable()
export class AdminMoneyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly payouts: PayoutsService,
  ) {}

  async listPayouts(query: AdminListQuery): Promise<Page<AdminPayout>> {
    const statuses = csv(query.status);
    const search = query.q?.trim();
    const where: Prisma.PayoutWhereInput = {
      status: statuses ? { in: statuses as never[] } : undefined,
      ...(search
        ? { OR: [{ reference: { contains: search } }, { seller: { fullName: { contains: search, mode: 'insensitive' } } }] }
        : {}),
    };
    const args = pageArgs(query);
    const [rows, total] = await Promise.all([
      this.prisma.payout.findMany({ where, include: { seller: true }, orderBy: { createdAt: 'desc' }, skip: args.skip, take: args.take }),
      this.prisma.payout.count({ where }),
    ]);
    const items = rows.map((row) => ({
      id: row.id,
      reference: row.reference,
      sellerName: displayName(row.seller),
      bankName: row.bankName,
      accountLast4: row.accountLast4,
      amountKobo: Number(row.amountKobo),
      status: row.status,
      requestedAt: row.createdAt.toISOString(),
      failureReason: row.failureReason,
    }));
    return pageOf(items, total, args);
  }

  async approvePayout(actor: Actor, id: string): Promise<void> {
    const payout = await this.payouts.approve(id);
    await this.prisma.$transaction((tx) =>
      recordAudit(tx, { actorId: actor.id, action: 'payout.approve', entityType: 'Payout', entityId: id, label: payout.bankName, details: { amountKobo: payout.amountKobo } }),
    );
  }

  async rejectPayout(actor: Actor, id: string, input: RejectPayoutDto): Promise<void> {
    await this.payouts.reject(id, input.reason);
    await this.prisma.$transaction((tx) =>
      recordAudit(tx, { actorId: actor.id, action: 'payout.reject', entityType: 'Payout', entityId: id, label: input.reason }),
    );
  }

  async getSettings(): Promise<FeeSettingsView> {
    return toView(await currentPlatformRules(this.prisma));
  }

  /** Each change is written as a new rule row, so past orders keep the fees they were sold at. */
  async updateSettings(actor: Actor, input: FeeSettingsDto): Promise<FeeSettingsView> {
    const before = await currentPlatformRules(this.prisma);
    const next: Partial<Record<keyof PlatformRules, number>> = {};
    if (input.sellerCommissionPercent !== undefined) next.sellerCommissionBps = Math.round(input.sellerCommissionPercent * 100);
    if (input.buyerProtectionPercent !== undefined) next.buyerProtectionBps = Math.round(input.buyerProtectionPercent * 100);
    if (input.minimumProtectionFeeKobo !== undefined) next.minimumProtectionFeeKobo = input.minimumProtectionFeeKobo;
    if (input.shipByDays !== undefined) next.shipByDays = input.shipByDays;
    if (input.autoConfirmDays !== undefined) next.autoConfirmDays = input.autoConfirmDays;
    if (input.payoutHoldDays !== undefined) next.payoutHoldDays = input.payoutHoldDays;
    if (input.minimumPayoutKobo !== undefined) next.minimumPayoutKobo = input.minimumPayoutKobo;

    const changed = (Object.keys(next) as (keyof PlatformRules)[]).filter((field) => next[field] !== before[field]);
    if (changed.length > 0) {
      await this.prisma.$transaction(async (tx) => {
        for (const field of changed) {
          await tx.feeRule.create({ data: { key: RULE_KEYS[field], value: next[field]!, createdBy: actor.id } });
        }
        await recordAudit(tx, {
          actorId: actor.id,
          action: 'settings.update',
          entityType: 'FeeRule',
          entityId: 'platform',
          label: 'Fee and delivery settings',
          details: { changed: changed.map((field) => ({ field, from: before[field], to: next[field] })) },
        });
      });
    }
    return this.getSettings();
  }

  /** Commission and protection changes, newest first. Each row shows the rates in force from that moment. */
  async feeHistory(): Promise<FeeChangeView[]> {
    const rows = await this.prisma.feeRule.findMany({
      where: { key: { in: [RULE_KEYS.sellerCommissionBps, RULE_KEYS.buyerProtectionBps] } },
      orderBy: { effectiveFrom: 'asc' },
    });
    const admins = new Map((await this.prisma.adminUser.findMany({ select: { id: true, name: true } })).map((a) => [a.id, a.name]));

    const moments = new Map<number, { at: Date; by: string | null; commission?: number; protection?: number }>();
    for (const row of rows) {
      const key = row.effectiveFrom.getTime();
      const moment = moments.get(key) ?? { at: row.effectiveFrom, by: row.createdBy };
      if (row.key === RULE_KEYS.sellerCommissionBps) moment.commission = row.value / 100;
      else moment.protection = row.value / 100;
      moments.set(key, moment);
    }

    let commission = DEFAULT_PLATFORM_RULES.sellerCommissionBps / 100;
    let protection = DEFAULT_PLATFORM_RULES.buyerProtectionBps / 100;
    const history = [...moments.values()]
      .sort((a, b) => a.at.getTime() - b.at.getTime())
      .map((moment) => {
        commission = moment.commission ?? commission;
        protection = moment.protection ?? protection;
        return {
          id: String(moment.at.getTime()),
          effectiveFrom: moment.at.toISOString(),
          commissionPercent: commission,
          protectionPercent: protection,
          changedBy: moment.by ? (admins.get(moment.by) ?? 'Removed staff') : 'System',
        };
      });
    return history.reverse();
  }
}

function toView(rules: PlatformRules): FeeSettingsView {
  return {
    sellerCommissionPercent: rules.sellerCommissionBps / 100,
    buyerProtectionPercent: rules.buyerProtectionBps / 100,
    minimumProtectionFeeKobo: rules.minimumProtectionFeeKobo,
    shipByDays: rules.shipByDays,
    autoConfirmDays: rules.autoConfirmDays,
    payoutHoldDays: rules.payoutHoldDays,
    minimumPayoutKobo: rules.minimumPayoutKobo,
  };
}
