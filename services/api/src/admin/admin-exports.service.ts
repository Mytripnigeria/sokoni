import { Injectable } from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';
import { recordAudit } from './audit.js';
import { AdminListingsService } from './admin-listings.service.js';
import { AdminOrdersService } from './admin-orders.service.js';
import { AdminMoneyService } from './admin-money.service.js';
import { AdminPeopleService } from './admin-people.service.js';
import { AdminTrustService } from './admin-trust.service.js';
import { AdminEngagementService } from './admin-engagement.service.js';
import { AdminDashboardService } from './admin-dashboard.service.js';
import type { AdminListQuery } from './admin.dto.js';
import { exportQuery } from './paging.js';
import { toCsv } from './csv.js';

/** The columns each export writes, in order. They match the fields of the screen the export comes from. */
const COLUMNS = {
  orders: ['id', 'listingTitle', 'buyerName', 'sellerName', 'status', 'itemPriceKobo', 'deliveryFeeKobo', 'buyerProtectionFeeKobo', 'buyerTotalKobo', 'sellerCommissionKobo', 'sellerEarningsKobo', 'courier', 'trackingCode', 'city', 'createdAt'],
  transactions: ['id', 'txRef', 'orderId', 'buyerName', 'amountKobo', 'status', 'createdAt'],
  payouts: ['id', 'reference', 'sellerName', 'bankName', 'accountLast4', 'amountKobo', 'status', 'requestedAt', 'failureReason'],
  customers: ['id', 'name', 'email', 'phone', 'city', 'orderCount', 'spendKobo', 'status', 'joinedAt'],
  sellers: ['id', 'shopName', 'ownerName', 'email', 'state', 'listingCount', 'salesCount', 'rating', 'verified', 'status', 'joinedAt'],
  listings: ['id', 'title', 'sellerName', 'categoryName', 'conditionName', 'priceKobo', 'status', 'featured', 'state', 'reportCount', 'createdAt'],
  audit: ['id', 'createdAt', 'actor', 'action', 'target'],
  sales: ['day', 'salesKobo'],
} as const;

export type ExportResource = keyof typeof COLUMNS;

type Actor = { id: string };

/** Builds CSV downloads from the same filters as the screens. Each export is recorded in the audit log. */
@Injectable()
export class AdminExportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly orders: AdminOrdersService,
    private readonly money: AdminMoneyService,
    private readonly people: AdminPeopleService,
    private readonly trust: AdminTrustService,
    private readonly listings: AdminListingsService,
    private readonly engagement: AdminEngagementService,
    private readonly dashboard: AdminDashboardService,
  ) {}

  async export(actor: Actor, resource: ExportResource, query: AdminListQuery): Promise<{ csv: string; rows: number }> {
    const q = exportQuery(query);
    const rows = await this.rowsFor(resource, q);
    await this.prisma.$transaction((tx) =>
      recordAudit(tx, { actorId: actor.id, action: 'export', entityType: 'Export', entityId: resource, label: `${resource} export`, details: { rows: rows.length, filters: { status: query.status ?? null, q: query.q ?? null } } }),
    );
    return { csv: toCsv(rows, [...COLUMNS[resource]]), rows: rows.length };
  }

  private async rowsFor(resource: ExportResource, query: AdminListQuery): Promise<Record<string, unknown>[]> {
    switch (resource) {
      case 'orders':
        return (await this.orders.listOrders(query)).items.map(flat);
      case 'transactions':
        return (await this.orders.transactions(query)).items.map(flat);
      case 'payouts':
        return (await this.money.listPayouts(query)).items.map(flat);
      case 'customers':
        return (await this.people.listCustomers(query)).items.map(flat);
      case 'sellers':
        return (await this.trust.listSellers(query)).items.map(flat);
      case 'listings':
        return (await this.listings.listListings(query)).items.map(flat);
      case 'audit':
        return (await this.engagement.listAudit(query)).items.map(flat);
      case 'sales': {
        const overview = await this.dashboard.overview();
        return overview.revenueLast14Days.map((point) => ({ day: point.label, salesKobo: point.value }));
      }
    }
  }
}

function flat(row: object): Record<string, unknown> {
  return { ...row };
}
