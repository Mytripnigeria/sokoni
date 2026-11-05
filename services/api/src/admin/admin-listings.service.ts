import { pageArgs, pageOf, type Page } from './paging.js';
import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { ListingStatus, Prisma, UserPackageStatus } from '@prisma/client';

import { ImageStorage } from '../listings/image-storage.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { recordAudit } from './audit.js';
import type { FeaturedPackageInput, GrantUserPackageDto, ListingPackageInput, PlaceFeaturedDto } from './admin.dto.js';
import { AdminListQuery } from './admin.dto.js';
import { csv, displayName } from './views.js';

const LISTING_STATUSES: ListingStatus[] = ['DRAFT', 'ACTIVE', 'RESERVED', 'SOLD', 'HIDDEN', 'REMOVED'];
const DAY_MS = 24 * 60 * 60 * 1000;

export interface AdminListing {
  id: string;
  title: string;
  sellerName: string;
  categoryName: string;
  conditionName: string;
  priceKobo: number;
  status: string;
  featured: boolean;
  boostedUntil: string | null;
  state: string;
  imageUrl: string | null;
  reportCount: number;
  createdAt: string;
}

export interface AdminListingDetail extends AdminListing {
  description: string;
  imageUrls: string[];
  seller: { id: string; shopName: string | null; verified: boolean; status: string };
  reports: { id: string; reason: string; reporterName: string; status: string; createdAt: string }[];
  placements: { id: string; featuredPackageName: string; endsAt: string }[];
}

export interface AdminListingPackage {
  id: string;
  name: string;
  listingCredits: number;
  durationDays: number;
  priceKobo: number;
  soldCount: number;
  active: boolean;
}

export interface AdminFeaturedPackage {
  id: string;
  name: string;
  placement: string;
  durationDays: number;
  priceKobo: number;
  slots: number;
  slotsTaken: number;
  active: boolean;
}

export interface AdminPlacement {
  id: string;
  listingId: string;
  listingTitle: string;
  startsAt: string;
  endsAt: string;
}

export interface AdminUserPackage {
  id: string;
  userName: string;
  packageName: string;
  status: string;
  creditsLeft: number;
  expiresAt: string;
}

type Actor = { id: string };

@Injectable()
export class AdminListingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: ImageStorage,
  ) {}

  // --- Advertisements ---

  async listListings(query: AdminListQuery): Promise<Page<AdminListing>> {
    const statuses = csv(query.status)?.filter((status): status is ListingStatus => (LISTING_STATUSES as string[]).includes(status));
    const search = query.q?.trim();
    const where: Prisma.ListingWhereInput = {
      status: statuses ? { in: statuses } : undefined,
      featuredAt: query.featured === 'true' ? { not: null } : undefined,
      reports: query.reported === 'true' ? { some: {} } : undefined,
      ...(search
        ? {
            OR: [
              { title: { contains: search, mode: 'insensitive' } },
              { seller: { fullName: { contains: search, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };
    const args = pageArgs(query);
    const [listings, total] = await Promise.all([
      this.prisma.listing.findMany({ where, orderBy: { createdAt: 'desc' }, skip: args.skip, take: args.take, include: listingInclude }),
      this.prisma.listing.count({ where }),
    ]);
    return pageOf(listings.map((listing) => this.toListing(listing)), total, args);
  }

  async getListing(id: string): Promise<AdminListingDetail> {
    const listing = await this.prisma.listing.findUnique({
      where: { id },
      include: {
        ...listingInclude,
        reports: { include: { reporter: true }, orderBy: { createdAt: 'desc' } },
        featuredPlacements: { where: { endedAt: null, endsAt: { gt: new Date() } }, include: { featuredPackage: true } },
      },
    });
    if (!listing) throw new NotFoundException('Advertisement not found');
    return {
      ...this.toListing(listing),
      description: listing.description,
      imageUrls: listing.images.map((image) => this.storage.urlFor(image.storageKey)),
      seller: {
        id: listing.sellerId,
        shopName: listing.seller.sellerProfile?.shopName ?? null,
        verified: listing.seller.sellerProfile?.verified ?? false,
        status: listing.seller.status,
      },
      reports: listing.reports.map((report) => ({
        id: report.id,
        reason: report.reason,
        reporterName: displayName(report.reporter),
        status: report.status,
        createdAt: report.createdAt.toISOString(),
      })),
      placements: listing.featuredPlacements.map((placement) => ({
        id: placement.id,
        featuredPackageName: placement.featuredPackage.name,
        endsAt: placement.endsAt.toISOString(),
      })),
    };
  }

  /** Sets or clears the staff "featured" flag. Featured listings are shown first in search. */
  async setFeatured(actor: Actor, id: string, featured: boolean): Promise<AdminListingDetail> {
    const listing = await this.requireListing(id);
    await this.prisma.$transaction(async (tx) => {
      await tx.listing.update({ where: { id }, data: { featuredAt: featured ? new Date() : null } });
      await recordAudit(tx, { actorId: actor.id, action: featured ? 'listing.feature' : 'listing.unfeature', entityType: 'Listing', entityId: id, label: listing.title });
    });
    return this.getListing(id);
  }

  async hide(actor: Actor, id: string): Promise<AdminListingDetail> {
    const listing = await this.requireListing(id);
    if (listing.status === 'RESERVED') throw new ConflictException('A buyer has reserved this item. Hide it after the order is settled.');
    if (listing.status !== 'ACTIVE') throw new ConflictException('Only live advertisements can be hidden');
    await this.setStatus(actor, listing, 'HIDDEN', 'listing.hide');
    return this.getListing(id);
  }

  async unhide(actor: Actor, id: string): Promise<AdminListingDetail> {
    const listing = await this.requireListing(id);
    if (listing.status !== 'HIDDEN') throw new ConflictException('Only hidden advertisements can be shown again');
    await this.setStatus(actor, listing, listing.publishedAt ? 'ACTIVE' : 'DRAFT', 'listing.unhide');
    return this.getListing(id);
  }

  async remove(actor: Actor, id: string): Promise<AdminListingDetail> {
    const listing = await this.requireListing(id);
    if (listing.status === 'RESERVED') throw new ConflictException('A buyer has reserved this item. Remove it after the order is settled.');
    if (listing.status === 'SOLD') throw new ConflictException('Sold items stay on record');
    await this.setStatus(actor, listing, 'REMOVED', 'listing.remove');
    return this.getListing(id);
  }

  async restore(actor: Actor, id: string): Promise<AdminListingDetail> {
    const listing = await this.requireListing(id);
    if (listing.status !== 'REMOVED') throw new ConflictException('Only removed advertisements can be restored');
    await this.setStatus(actor, listing, listing.publishedAt ? 'ACTIVE' : 'DRAFT', 'listing.restore');
    return this.getListing(id);
  }

  // --- Listing packages ---

  async listListingPackages(): Promise<AdminListingPackage[]> {
    const packages = await this.prisma.listingPackage.findMany({ include: { _count: { select: { userPackages: true } } }, orderBy: { priceKobo: 'asc' } });
    return packages.map((pkg) => ({
      id: pkg.id,
      name: pkg.name,
      listingCredits: pkg.listingCredits,
      durationDays: pkg.durationDays,
      priceKobo: Number(pkg.priceKobo),
      soldCount: pkg._count.userPackages,
      active: pkg.active,
    }));
  }

  async createListingPackage(actor: Actor, input: ListingPackageInput): Promise<AdminListingPackage> {
    if (!input.name || !input.listingCredits || !input.durationDays || input.priceKobo === undefined) {
      throw new BadRequestException('Give the package a name, credits, a duration and a price');
    }
    const pkg = await this.prisma.$transaction(async (tx) => {
      const created = await tx.listingPackage.create({
        data: {
          name: input.name!,
          listingCredits: input.listingCredits!,
          durationDays: input.durationDays!,
          priceKobo: BigInt(input.priceKobo!),
          active: input.active ?? true,
        },
      });
      await recordAudit(tx, { actorId: actor.id, action: 'listing_package.create', entityType: 'ListingPackage', entityId: created.id, label: created.name });
      return created;
    });
    return { id: pkg.id, name: pkg.name, listingCredits: pkg.listingCredits, durationDays: pkg.durationDays, priceKobo: Number(pkg.priceKobo), soldCount: 0, active: pkg.active };
  }

  async updateListingPackage(actor: Actor, id: string, input: ListingPackageInput): Promise<AdminListingPackage> {
    await this.prisma.$transaction(async (tx) => {
      const updated = await tx.listingPackage.update({
        where: { id },
        data: {
          name: input.name,
          listingCredits: input.listingCredits,
          durationDays: input.durationDays,
          priceKobo: input.priceKobo === undefined ? undefined : BigInt(input.priceKobo),
          active: input.active,
        },
      });
      await recordAudit(tx, { actorId: actor.id, action: 'listing_package.update', entityType: 'ListingPackage', entityId: id, label: updated.name, details: { active: updated.active, priceKobo: Number(updated.priceKobo) } });
    }).catch(notFoundOnMissing('Package not found'));
    return (await this.listListingPackages()).find((pkg) => pkg.id === id)!;
  }

  // --- Featured packages and placements ---

  async listFeaturedPackages(): Promise<AdminFeaturedPackage[]> {
    const now = new Date();
    const packages = await this.prisma.featuredPackage.findMany({
      include: { placements: { where: { endedAt: null, endsAt: { gt: now } }, select: { id: true } } },
      orderBy: { name: 'asc' },
    });
    return packages.map((pkg) => ({
      id: pkg.id,
      name: pkg.name,
      placement: pkg.placement,
      durationDays: pkg.durationDays,
      priceKobo: Number(pkg.priceKobo),
      slots: pkg.slots,
      slotsTaken: pkg.placements.length,
      active: pkg.active,
    }));
  }

  async createFeaturedPackage(actor: Actor, input: FeaturedPackageInput): Promise<AdminFeaturedPackage> {
    if (!input.name || !input.placement || !input.durationDays || input.priceKobo === undefined || !input.slots) {
      throw new BadRequestException('Give the slot a name, where it shows, a duration, a price and a number of slots');
    }
    const pkg = await this.prisma.$transaction(async (tx) => {
      const created = await tx.featuredPackage.create({
        data: {
          name: input.name!,
          placement: input.placement!,
          durationDays: input.durationDays!,
          priceKobo: BigInt(input.priceKobo!),
          slots: input.slots!,
          active: input.active ?? true,
        },
      });
      await recordAudit(tx, { actorId: actor.id, action: 'featured_package.create', entityType: 'FeaturedPackage', entityId: created.id, label: created.name });
      return created;
    });
    return (await this.listFeaturedPackages()).find((item) => item.id === pkg.id)!;
  }

  async updateFeaturedPackage(actor: Actor, id: string, input: FeaturedPackageInput): Promise<AdminFeaturedPackage> {
    await this.prisma.$transaction(async (tx) => {
      const updated = await tx.featuredPackage.update({
        where: { id },
        data: {
          name: input.name,
          placement: input.placement,
          durationDays: input.durationDays,
          priceKobo: input.priceKobo === undefined ? undefined : BigInt(input.priceKobo),
          slots: input.slots,
          active: input.active,
        },
      });
      await recordAudit(tx, { actorId: actor.id, action: 'featured_package.update', entityType: 'FeaturedPackage', entityId: id, label: updated.name, details: { active: updated.active, slots: updated.slots } });
    }).catch(notFoundOnMissing('Featured slot not found'));
    return (await this.listFeaturedPackages()).find((item) => item.id === id)!;
  }

  async placeFeatured(actor: Actor, packageId: string, input: PlaceFeaturedDto): Promise<AdminFeaturedPackage> {
    const now = new Date();
    const pkg = await this.prisma.featuredPackage.findUnique({
      where: { id: packageId },
      include: { placements: { where: { endedAt: null, endsAt: { gt: now } }, select: { id: true } } },
    });
    if (!pkg) throw new NotFoundException('Featured slot not found');
    if (!pkg.active) throw new ConflictException('This slot is switched off');
    if (pkg.placements.length >= pkg.slots) throw new ConflictException('Every slot in this package is taken');

    const listing = await this.requireListing(input.listingId);
    if (listing.status !== 'ACTIVE') throw new ConflictException('Only a live advertisement can be featured');
    const days = input.days ?? pkg.durationDays;

    await this.prisma.$transaction(async (tx) => {
      const placement = await tx.featuredPlacement.create({
        data: {
          featuredPackageId: pkg.id,
          listingId: listing.id,
          startsAt: now,
          endsAt: new Date(now.getTime() + days * DAY_MS),
          createdById: actor.id,
        },
      });
      await recordAudit(tx, { actorId: actor.id, action: 'featured.place', entityType: 'FeaturedPlacement', entityId: placement.id, label: listing.title, details: { slot: pkg.name, days } });
    });
    return (await this.listFeaturedPackages()).find((item) => item.id === packageId)!;
  }

  /** The placements running right now in one slot. */
  async listPlacements(packageId: string): Promise<AdminPlacement[]> {
    const rows = await this.prisma.featuredPlacement.findMany({
      where: { featuredPackageId: packageId, endedAt: null, endsAt: { gt: new Date() } },
      include: { listing: true },
      orderBy: { endsAt: 'asc' },
    });
    return rows.map((row) => ({
      id: row.id,
      listingId: row.listingId,
      listingTitle: row.listing.title,
      startsAt: row.startsAt.toISOString(),
      endsAt: row.endsAt.toISOString(),
    }));
  }

  async endPlacement(actor: Actor, placementId: string): Promise<void> {
    const placement = await this.prisma.featuredPlacement.findUnique({ where: { id: placementId }, include: { listing: true } });
    if (!placement || placement.endedAt) throw new NotFoundException('That placement is not running');
    await this.prisma.$transaction(async (tx) => {
      await tx.featuredPlacement.update({ where: { id: placementId }, data: { endedAt: new Date() } });
      await recordAudit(tx, { actorId: actor.id, action: 'featured.end', entityType: 'FeaturedPlacement', entityId: placementId, label: placement.listing.title });
    });
  }

  // --- User packages (listing packages held by sellers) ---

  async listUserPackages(query: AdminListQuery): Promise<Page<AdminUserPackage>> {
    const statuses = csv(query.status)?.filter((status) => ['ACTIVE', 'EXPIRED', 'CANCELLED'].includes(status));
    const now = new Date();
    // "Expired" also covers active packages whose end date has passed, even before a sweep writes it down.
    const clauses: Prisma.UserPackageWhereInput[] = (statuses ?? []).map((status) =>
      status === 'EXPIRED'
        ? { OR: [{ status: 'EXPIRED' }, { status: 'ACTIVE', expiresAt: { lt: now } }] }
        : status === 'ACTIVE'
          ? { status: 'ACTIVE', expiresAt: { gte: now } }
          : { status: status as 'CANCELLED' },
    );
    const where: Prisma.UserPackageWhereInput = clauses.length > 0 ? { OR: clauses } : {};
    const args = pageArgs(query);
    const [rows, total] = await Promise.all([
      this.prisma.userPackage.findMany({ where, include: { user: true, listingPackage: true }, orderBy: { createdAt: 'desc' }, skip: args.skip, take: args.take }),
      this.prisma.userPackage.count({ where }),
    ]);
    const items = rows.map((row) => ({
      id: row.id,
      userName: displayName(row.user),
      packageName: row.listingPackage.name,
      status: row.status === 'ACTIVE' && row.expiresAt.getTime() < now.getTime() ? 'EXPIRED' : row.status,
      creditsLeft: row.creditsLeft,
      expiresAt: row.expiresAt.toISOString(),
    }));
    return pageOf(items, total, args);
  }

  async grantUserPackage(actor: Actor, input: GrantUserPackageDto): Promise<AdminUserPackage> {
    const pkg = await this.prisma.listingPackage.findUnique({ where: { id: input.listingPackageId } });
    if (!pkg) throw new NotFoundException('Package not found');
    if (!pkg.active) throw new ConflictException('This package is switched off');
    const user = await this.prisma.user.findUnique({ where: { id: input.userId } });
    if (!user) throw new NotFoundException('Customer not found');

    const now = new Date();
    const row = await this.prisma.$transaction(async (tx) => {
      const created = await tx.userPackage.create({
        data: {
          userId: user.id,
          listingPackageId: pkg.id,
          creditsLeft: pkg.listingCredits,
          startsAt: now,
          expiresAt: new Date(now.getTime() + pkg.durationDays * DAY_MS),
          grantedById: actor.id,
        },
      });
      await recordAudit(tx, { actorId: actor.id, action: 'user_package.grant', entityType: 'UserPackage', entityId: created.id, label: `${displayName(user)} · ${pkg.name}` });
      return created;
    });
    return {
      id: row.id,
      userName: displayName(user),
      packageName: pkg.name,
      status: 'ACTIVE',
      creditsLeft: row.creditsLeft,
      expiresAt: row.expiresAt.toISOString(),
    };
  }

  async cancelUserPackage(actor: Actor, id: string): Promise<void> {
    const row = await this.prisma.userPackage.findUnique({ where: { id }, include: { user: true, listingPackage: true } });
    if (!row) throw new NotFoundException('User package not found');
    if (row.status !== 'ACTIVE') throw new ConflictException('Only an active package can be cancelled');
    await this.prisma.$transaction(async (tx) => {
      await tx.userPackage.update({ where: { id }, data: { status: 'CANCELLED' } });
      await recordAudit(tx, { actorId: actor.id, action: 'user_package.cancel', entityType: 'UserPackage', entityId: id, label: `${displayName(row.user)} · ${row.listingPackage.name}` });
    });
  }

  private async setStatus(actor: Actor, listing: { id: string; title: string; status: ListingStatus }, to: ListingStatus, action: string) {
    await this.prisma.$transaction(async (tx) => {
      await tx.listing.update({ where: { id: listing.id }, data: { status: to } });
      await recordAudit(tx, { actorId: actor.id, action, entityType: 'Listing', entityId: listing.id, label: listing.title, details: { from: listing.status, to } });
    });
  }

  private async requireListing(id: string) {
    const listing = await this.prisma.listing.findUnique({ where: { id } });
    if (!listing) throw new NotFoundException('Advertisement not found');
    return listing;
  }

  private toListing(listing: ListingRecord): AdminListing {
    const cover = listing.images[0];
    return {
      id: listing.id,
      title: listing.title,
      sellerName: displayName(listing.seller),
      categoryName: listing.category.name,
      conditionName: listing.condition.name,
      priceKobo: Number(listing.priceKobo),
      status: listing.status,
      featured: listing.featuredAt !== null,
      boostedUntil: listing.boostedUntil?.toISOString() ?? null,
      state: listing.state,
      imageUrl: cover ? this.storage.urlFor(cover.storageKey) : null,
      reportCount: listing._count.reports,
      createdAt: listing.createdAt.toISOString(),
    };
  }
}

const listingInclude = {
  images: { orderBy: { position: 'asc' as const } },
  category: true,
  condition: true,
  seller: { include: { sellerProfile: true } },
  _count: { select: { reports: true } },
} satisfies Prisma.ListingInclude;

type ListingRecord = Prisma.ListingGetPayload<{ include: typeof listingInclude }>;

function notFoundOnMissing(message: string) {
  return (error: unknown): never => {
    if (typeof error === 'object' && error !== null && (error as { code?: string }).code === 'P2025') {
      throw new NotFoundException(message);
    }
    throw error;
  };
}
