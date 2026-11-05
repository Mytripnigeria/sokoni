import { pageArgs, pageOf, type Page } from './paging.js';
import type { Prisma, ReportStatus, UserStatus, VerificationStatus } from '@prisma/client';
import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';
import { recordAudit } from './audit.js';
import type { AdminListQuery, ReportActionDto, RejectVerificationDto } from './admin.dto.js';
import { csv, displayName } from './views.js';

export interface AdminSeller {
  id: string;
  shopName: string;
  ownerName: string;
  email: string;
  state: string;
  listingCount: number;
  salesCount: number;
  rating: number;
  verified: boolean;
  status: string;
  joinedAt: string;
}

export interface AdminVerification {
  id: string;
  userId: string;
  sellerName: string;
  shopName: string;
  idType: string;
  bankAccountName: string;
  status: string;
  submittedAt: string;
  rejectionReason: string | null;
}

export interface AdminReview {
  id: string;
  reviewerName: string;
  sellerName: string;
  orderId: string;
  rating: number;
  comment: string;
  hidden: boolean;
  createdAt: string;
}

export interface AdminReport {
  id: string;
  targetType: 'LISTING' | 'USER';
  targetName: string;
  reporterName: string;
  reason: string;
  status: string;
  createdAt: string;
  listingId: string | null;
  targetUserId: string | null;
}

type Actor = { id: string };

@Injectable()
export class AdminTrustService {
  constructor(private readonly prisma: PrismaService) {}

  // --- Sellers ---

  async listSellers(query: AdminListQuery): Promise<Page<AdminSeller>> {
    const search = query.q?.trim();
    const accountStatuses = csv(query.status)?.filter((item): item is UserStatus => ['ACTIVE', 'SUSPENDED', 'BANNED'].includes(item));
    const where: Prisma.SellerProfileWhereInput = {
      verified: query.verified === 'true' ? true : query.verified === 'false' ? false : undefined,
      user: accountStatuses ? { status: { in: accountStatuses } } : undefined,
      ...(search
        ? {
            OR: [
              { shopName: { contains: search, mode: 'insensitive' } },
              { user: { fullName: { contains: search, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };
    const args = pageArgs(query);
    const [profiles, total] = await Promise.all([
      this.prisma.sellerProfile.findMany({ where, include: { user: true, pickupAddress: true }, orderBy: { createdAt: 'desc' }, skip: args.skip, take: args.take }),
      this.prisma.sellerProfile.count({ where }),
    ]);
    const ids = profiles.map((profile) => profile.userId);
    const [listingCounts, saleCounts, ratings] = await Promise.all([
      this.prisma.listing.groupBy({ by: ['sellerId'], where: { sellerId: { in: ids } }, _count: { _all: true } }),
      this.prisma.order.groupBy({ by: ['sellerId'], where: { sellerId: { in: ids }, status: 'COMPLETED' }, _count: { _all: true } }),
      this.prisma.review.groupBy({ by: ['revieweeId'], where: { revieweeId: { in: ids }, hidden: false }, _avg: { rating: true } }),
    ]);
    const listings = new Map(listingCounts.map((row) => [row.sellerId, row._count._all]));
    const sales = new Map(saleCounts.map((row) => [row.sellerId, row._count._all]));
    const averages = new Map(ratings.map((row) => [row.revieweeId, row._avg.rating ?? 0]));

    const items = profiles.map((profile) => ({
      id: profile.userId,
      shopName: profile.shopName,
      ownerName: displayName(profile.user),
      email: profile.user.email ?? '',
      state: profile.pickupAddress?.state ?? '',
      listingCount: listings.get(profile.userId) ?? 0,
      salesCount: sales.get(profile.userId) ?? 0,
      rating: Math.round((averages.get(profile.userId) ?? 0) * 10) / 10,
      verified: profile.verified,
      status: profile.user.status,
      joinedAt: profile.createdAt.toISOString(),
    }));
    return pageOf(items, total, args);
  }

  async setVerified(actor: Actor, sellerId: string, verified: boolean): Promise<void> {
    const profile = await this.prisma.sellerProfile.findUnique({ where: { userId: sellerId } });
    if (!profile) throw new NotFoundException('Seller not found');
    await this.prisma.$transaction(async (tx) => {
      await tx.sellerProfile.update({ where: { userId: sellerId }, data: { verified } });
      await recordAudit(tx, {
        actorId: actor.id,
        action: verified ? 'seller.verify' : 'seller.unverify',
        entityType: 'SellerProfile',
        entityId: profile.id,
        label: profile.shopName,
      });
    });
  }

  // --- Verification queue ---

  async listVerifications(query: AdminListQuery): Promise<Page<AdminVerification>> {
    const statuses = csv(query.status)?.filter((item): item is VerificationStatus => ['PENDING', 'APPROVED', 'REJECTED'].includes(item));
    const search = query.q?.trim();
    const where: Prisma.SellerVerificationWhereInput = {
      status: statuses ? { in: statuses } : undefined,
      ...(search
        ? {
            user: {
              OR: [
                { fullName: { contains: search, mode: 'insensitive' } },
                { sellerProfile: { shopName: { contains: search, mode: 'insensitive' } } },
              ],
            },
          }
        : {}),
    };
    const args = pageArgs(query);
    const [rows, total] = await Promise.all([
      this.prisma.sellerVerification.findMany({
        where,
        include: { user: { include: { sellerProfile: true } } },
        orderBy: { submittedAt: 'desc' },
        skip: args.skip,
        take: args.take,
      }),
      this.prisma.sellerVerification.count({ where }),
    ]);
    const items = rows.map((row) => ({
      id: row.id,
      userId: row.userId,
      sellerName: displayName(row.user),
      shopName: row.user.sellerProfile?.shopName ?? '',
      idType: row.idType,
      bankAccountName: row.bankAccountName,
      status: row.status,
      submittedAt: row.submittedAt.toISOString(),
      rejectionReason: row.rejectionReason,
    }));
    return pageOf(items, total, args);
  }

  async approveVerification(actor: Actor, id: string): Promise<void> {
    const row = await this.pendingVerification(id);
    await this.prisma.$transaction(async (tx) => {
      await tx.sellerVerification.update({
        where: { id },
        data: { status: 'APPROVED', reviewedAt: new Date(), reviewedById: actor.id, rejectionReason: null },
      });
      await tx.sellerProfile.update({ where: { userId: row.userId }, data: { verified: true } });
      await recordAudit(tx, { actorId: actor.id, action: 'verification.approve', entityType: 'SellerVerification', entityId: id, label: row.user.sellerProfile?.shopName ?? displayName(row.user) });
    });
  }

  async rejectVerification(actor: Actor, id: string, input: RejectVerificationDto): Promise<void> {
    const row = await this.pendingVerification(id);
    await this.prisma.$transaction(async (tx) => {
      await tx.sellerVerification.update({
        where: { id },
        data: { status: 'REJECTED', reviewedAt: new Date(), reviewedById: actor.id, rejectionReason: input.reason },
      });
      await recordAudit(tx, { actorId: actor.id, action: 'verification.reject', entityType: 'SellerVerification', entityId: id, label: row.user.sellerProfile?.shopName ?? displayName(row.user), details: { reason: input.reason } });
    });
  }

  private async pendingVerification(id: string) {
    const row = await this.prisma.sellerVerification.findUnique({ where: { id }, include: { user: { include: { sellerProfile: true } } } });
    if (!row) throw new NotFoundException('Verification not found');
    if (row.status !== 'PENDING') throw new ConflictException('This verification has already been decided');
    return row;
  }

  // --- Reviews ---

  async listReviews(query: AdminListQuery): Promise<Page<AdminReview>> {
    const search = query.q?.trim();
    const where: Prisma.ReviewWhereInput = {
      hidden: query.hidden === 'true' ? true : query.hidden === 'false' ? false : undefined,
      rating: query.maxRating ? { lte: Number(query.maxRating) } : undefined,
      ...(search ? { comment: { contains: search, mode: 'insensitive' } } : {}),
    };
    const args = pageArgs(query);
    const [reviews, total] = await Promise.all([
      this.prisma.review.findMany({
        where,
        include: { reviewer: true, reviewee: { include: { sellerProfile: true } } },
        orderBy: { createdAt: 'desc' },
        skip: args.skip,
        take: args.take,
      }),
      this.prisma.review.count({ where }),
    ]);
    const items = reviews.map((review) => ({
      id: review.id,
      reviewerName: displayName(review.reviewer),
      sellerName: review.reviewee.sellerProfile?.shopName ?? displayName(review.reviewee),
      orderId: review.orderId,
      rating: review.rating,
      comment: review.comment ?? '',
      hidden: review.hidden,
      createdAt: review.createdAt.toISOString(),
    }));
    return pageOf(items, total, args);
  }

  async setReviewHidden(actor: Actor, id: string, hidden: boolean): Promise<void> {
    const review = await this.prisma.review.findUnique({ where: { id } });
    if (!review) throw new NotFoundException('Review not found');
    await this.prisma.$transaction(async (tx) => {
      await tx.review.update({ where: { id }, data: { hidden } });
      await recordAudit(tx, { actorId: actor.id, action: hidden ? 'review.hide' : 'review.show', entityType: 'Review', entityId: id, label: `Review on order ${review.orderId}` });
    });
  }

  // --- Reports ---

  async listReports(query: AdminListQuery): Promise<Page<AdminReport>> {
    const statuses = csv(query.status)?.filter((item): item is ReportStatus => ['OPEN', 'ACTIONED', 'DISMISSED'].includes(item));
    const search = query.q?.trim();
    const where: Prisma.ReportWhereInput = {
      status: statuses ? { in: statuses } : undefined,
      listingId: query.type === 'LISTING' ? { not: null } : query.type === 'USER' ? null : undefined,
      ...(search ? { OR: [{ reason: { contains: search, mode: 'insensitive' } }, { listing: { title: { contains: search, mode: 'insensitive' } } }] } : {}),
    };
    const args = pageArgs(query);
    const [reports, total] = await Promise.all([
      this.prisma.report.findMany({
        where,
        include: { reporter: true, listing: true },
        orderBy: { createdAt: 'desc' },
        skip: args.skip,
        take: args.take,
      }),
      this.prisma.report.count({ where }),
    ]);
    // Account reports name the reported account. Its name is looked up in one query for the whole page.
    const targetUsers = await this.prisma.user.findMany({
      where: { id: { in: reports.map((report) => report.targetUserId).filter((id): id is string => Boolean(id)) } },
    });
    const users = new Map(targetUsers.map((user) => [user.id, user]));
    const items = reports.map((report) => {
      const isListing = report.listingId !== null;
      const targetName = isListing
        ? report.listing!.title
        : displayName(users.get(report.targetUserId ?? '') ?? { fullName: null, email: null });
      return {
        id: report.id,
        targetType: isListing ? ('LISTING' as const) : ('USER' as const),
        targetName,
        reporterName: displayName(report.reporter),
        reason: report.reason,
        status: report.status,
        createdAt: report.createdAt.toISOString(),
        listingId: report.listingId,
        targetUserId: report.targetUserId,
      };
    });
    return pageOf(items, total, args);
  }

  /** Acts on an open report. A listing report can hide or remove the listing. A user report can suspend the user. */
  async actOnReport(actor: Actor, id: string, input: ReportActionDto): Promise<void> {
    const report = await this.openReport(id);
    if (input.action === 'NONE') throw new BadRequestException('To close a report without action, dismiss it');

    await this.prisma.$transaction(async (tx) => {
      if (report.listingId) {
        if (input.action === 'SUSPEND_USER') throw new BadRequestException('This report is about an advertisement');
        const listing = await tx.listing.findUniqueOrThrow({ where: { id: report.listingId } });
        if (listing.status === 'RESERVED' || listing.status === 'SOLD') {
          throw new ConflictException('This item is reserved or sold. Action it from the order instead.');
        }
        const to = input.action === 'REMOVE_LISTING' ? 'REMOVED' : 'HIDDEN';
        await tx.listing.update({ where: { id: listing.id }, data: { status: to } });
        await recordAudit(tx, { actorId: actor.id, action: 'report.action', entityType: 'Report', entityId: id, label: listing.title, details: { listingStatus: to } });
      } else {
        if (input.action !== 'SUSPEND_USER') throw new BadRequestException('This report is about an account. It can only suspend the account.');
        const user = await tx.user.findUniqueOrThrow({ where: { id: report.targetUserId! } });
        await tx.user.update({ where: { id: user.id }, data: { status: 'SUSPENDED' } });
        await recordAudit(tx, { actorId: actor.id, action: 'report.action', entityType: 'Report', entityId: id, label: displayName(user), details: { userStatus: 'SUSPENDED' } });
      }
      await tx.report.update({
        where: { id },
        data: { status: 'ACTIONED', resolutionNote: input.note ?? null, resolvedAt: new Date(), resolvedById: actor.id },
      });
    });
  }

  async dismissReport(actor: Actor, id: string, note?: string): Promise<void> {
    await this.openReport(id);
    await this.prisma.$transaction(async (tx) => {
      await tx.report.update({
        where: { id },
        data: { status: 'DISMISSED', resolutionNote: note ?? null, resolvedAt: new Date(), resolvedById: actor.id },
      });
      await recordAudit(tx, { actorId: actor.id, action: 'report.dismiss', entityType: 'Report', entityId: id, label: 'Report dismissed' });
    });
  }

  private async openReport(id: string) {
    const report = await this.prisma.report.findUnique({ where: { id } });
    if (!report) throw new NotFoundException('Report not found');
    if (report.status !== 'OPEN') throw new ConflictException('This report has already been closed');
    return report;
  }
}
