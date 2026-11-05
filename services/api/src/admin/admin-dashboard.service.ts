import { Injectable } from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';
import { DAY, lagosDayLabel, startOfLagosDay, toAdminOrder, orderInclude, type AdminOrder } from './views.js';

/** Orders that count as sales: paid, and not cancelled or refunded before payment finished. */
const SALE_STATUSES = [
  'PAID',
  'AWAITING_SHIPMENT',
  'LABEL_CREATED',
  'IN_TRANSIT',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'DELIVERY_FAILED',
  'RETURN_IN_PROGRESS',
  'DISPUTED',
  'COMPLETED',
] as const;

const PIPELINE_GROUPS: { label: string; statuses: string[] }[] = [
  { label: 'Awaiting payment', statuses: ['PENDING_PAYMENT'] },
  { label: 'Paid, to ship', statuses: ['PAID', 'AWAITING_SHIPMENT', 'LABEL_CREATED'] },
  { label: 'In transit', statuses: ['IN_TRANSIT', 'OUT_FOR_DELIVERY'] },
  { label: 'Delivered, in escrow', statuses: ['DELIVERED'] },
  { label: 'Completed', statuses: ['COMPLETED'] },
];

export interface DashboardView {
  stats: {
    salesTodayKobo: number;
    salesTodayDelta: number;
    ordersToday: number;
    ordersTodayDelta: number;
    activeListings: number;
    pendingVerifications: number;
    openReports: number;
    openDisputes: number;
    payoutsWaitingKobo: number;
    payoutsWaitingCount: number;
  };
  revenueLast14Days: { label: string; value: number }[];
  orderPipeline: { label: string; value: number }[];
  recentOrders: AdminOrder[];
  newestSellers: { id: string; shopName: string; ownerName: string; state: string; status: 'APPROVED' | 'PENDING' }[];
}

@Injectable()
export class AdminDashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async overview(now = new Date()): Promise<DashboardView> {
    const todayStart = startOfLagosDay(now);
    const yesterdayStart = new Date(todayStart.getTime() - DAY);
    const fourteenDaysAgo = new Date(todayStart.getTime() - 13 * DAY);
    const saleWhere = { status: { in: [...SALE_STATUSES] } };

    const [todaySales, yesterdaySales, todayOrders, yesterdayOrders, recent, pipelineRows, series, listingsActive, pendingVerifications, openReports, openDisputes, payouts, sellers] =
      await Promise.all([
        this.prisma.order.aggregate({
          where: { ...saleWhere, paidAt: { gte: todayStart, lt: now } },
          _sum: { buyerTotalKobo: true },
        }),
        this.prisma.order.aggregate({
          where: { ...saleWhere, paidAt: { gte: yesterdayStart, lt: todayStart } },
          _sum: { buyerTotalKobo: true },
        }),
        this.prisma.order.count({ where: { createdAt: { gte: todayStart } } }),
        this.prisma.order.count({ where: { createdAt: { gte: yesterdayStart, lt: todayStart } } }),
        this.prisma.order.findMany({ orderBy: { createdAt: 'desc' }, take: 6, include: orderInclude }),
        this.prisma.order.groupBy({ by: ['status'], _count: { _all: true } }),
        this.prisma.order.findMany({
          where: { ...saleWhere, paidAt: { gte: fourteenDaysAgo } },
          select: { paidAt: true, buyerTotalKobo: true },
        }),
        this.prisma.listing.count({ where: { status: 'ACTIVE' } }),
        this.prisma.sellerVerification.count({ where: { status: 'PENDING' } }),
        this.prisma.report.count({ where: { status: 'OPEN' } }),
        this.prisma.dispute.count({ where: { status: 'OPEN' } }),
        this.prisma.payout.aggregate({
          where: { status: 'REQUESTED' },
          _sum: { amountKobo: true },
          _count: { _all: true },
        }),
        this.prisma.sellerProfile.findMany({
          orderBy: { createdAt: 'desc' },
          take: 3,
          include: { user: true, pickupAddress: true },
        }),
      ]);

    const todayKobo = Number(todaySales._sum.buyerTotalKobo ?? 0n);
    const yesterdayKobo = Number(yesterdaySales._sum.buyerTotalKobo ?? 0n);

    return {
      stats: {
        salesTodayKobo: todayKobo,
        salesTodayDelta: percentChange(todayKobo, yesterdayKobo),
        ordersToday: todayOrders,
        ordersTodayDelta: percentChange(todayOrders, yesterdayOrders),
        activeListings: listingsActive,
        pendingVerifications,
        openReports,
        openDisputes,
        payoutsWaitingKobo: Number(payouts._sum.amountKobo ?? 0n),
        payoutsWaitingCount: payouts._count._all,
      },
      revenueLast14Days: buildSeries(series, now, todayStart),
      orderPipeline: PIPELINE_GROUPS.map((group) => ({
        label: group.label,
        value: pipelineRows
          .filter((row) => group.statuses.includes(row.status))
          .reduce((sum, row) => sum + row._count._all, 0),
      })),
      recentOrders: recent.map(toAdminOrder),
      newestSellers: sellers.map((seller) => ({
        id: seller.userId,
        shopName: seller.shopName,
        ownerName: seller.user.fullName ?? seller.user.email ?? 'Sokoni seller',
        state: seller.pickupAddress?.state ?? '',
        status: seller.verified ? 'APPROVED' : 'PENDING',
      })),
    };
  }
}

function percentChange(today: number, yesterday: number): number {
  if (yesterday === 0) return 0;
  return Math.round(((today - yesterday) / yesterday) * 1000) / 10;
}

/** One point per Lagos day for the last 14 days, oldest first. Days with no sales show 0. */
function buildSeries(
  rows: { paidAt: Date | null; buyerTotalKobo: bigint }[],
  now: Date,
  todayStart: Date,
): { label: string; value: number }[] {
  const days = Array.from({ length: 14 }, (_, index) => new Date(todayStart.getTime() - (13 - index) * DAY));
  return days.map((dayStart) => {
    const dayEnd = dayStart.getTime() + DAY;
    const total = rows
      .filter((row) => row.paidAt && row.paidAt.getTime() >= dayStart.getTime() && row.paidAt.getTime() < dayEnd && row.paidAt <= now)
      .reduce((sum, row) => sum + Number(row.buyerTotalKobo), 0);
    return { label: lagosDayLabel(dayStart), value: total };
  });
}
