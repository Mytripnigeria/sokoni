import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { ListingStatus, Prisma } from '@prisma/client';

import { PrismaService } from '../prisma/prisma.service.js';
import { UsersService } from '../users/users.service.js';
import { CreateListingDto, SearchListingsDto, UpdateListingDto } from './listings.dto.js';
import { ImageStorage } from './image-storage.js';
import { listingInclude, toListingView, type ListingView } from './listing.view.js';

interface CatalogueRefs {
  categoryId?: string;
  conditionId?: string;
  brandId?: string | null;
  sizeId?: string | null;
}

const MAX_PHOTOS = 12;
const MAX_PHOTO_BYTES = 8 * 1024 * 1024;

/** Photo types we accept, checked by their first bytes (magic numbers), not the client's claimed type. */
const PHOTO_SIGNATURES: { extension: string; matches: (b: Buffer) => boolean }[] = [
  { extension: 'jpg', matches: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { extension: 'png', matches: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  {
    extension: 'webp',
    matches: (b) => b.subarray(0, 4).toString('ascii') === 'RIFF' && b.subarray(8, 12).toString('ascii') === 'WEBP',
  },
];

export interface SearchResult {
  items: ListingView[];
  nextCursor: string | null;
}

@Injectable()
export class ListingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: ImageStorage,
    private readonly users: UsersService,
  ) {}

  async create(sellerId: string, input: CreateListingDto): Promise<ListingView> {
    await this.assertCatalogueRefs(input);
    const listing = await this.prisma.listing.create({
      data: {
        sellerId,
        title: input.title,
        description: input.description,
        categoryId: input.categoryId,
        brandId: input.brandId || null,
        sizeId: input.sizeId || null,
        conditionId: input.conditionId,
        colour: input.colour || null,
        priceKobo: BigInt(input.priceKobo),
        weightGrams: input.weightGrams,
        parcelSize: input.parcelSize,
        state: input.state,
        status: 'DRAFT',
      },
      include: listingInclude,
    });
    return this.view(listing, sellerId, false);
  }

  async update(sellerId: string, listingId: string, input: UpdateListingDto): Promise<ListingView> {
    const current = await this.requireOwned(sellerId, listingId);
    if (current.status === 'RESERVED' || current.status === 'SOLD' || current.status === 'REMOVED') {
      throw new ConflictException(`A ${current.status.toLowerCase()} listing cannot be edited`);
    }
    await this.assertCatalogueRefs(input);

    const listing = await this.prisma.listing.update({
      where: { id: listingId },
      data: {
        title: input.title,
        description: input.description,
        categoryId: input.categoryId,
        brandId: input.brandId === undefined ? undefined : input.brandId || null,
        sizeId: input.sizeId === undefined ? undefined : input.sizeId || null,
        conditionId: input.conditionId,
        colour: input.colour === undefined ? undefined : input.colour || null,
        priceKobo: input.priceKobo === undefined ? undefined : BigInt(input.priceKobo),
        weightGrams: input.weightGrams,
        parcelSize: input.parcelSize,
        state: input.state,
      },
      include: listingInclude,
    });
    return this.view(listing, sellerId, false);
  }

  /** Makes a draft or hidden listing visible in search. Needs a pickup address and at least one photo. */
  async publish(sellerId: string, listingId: string): Promise<ListingView> {
    const current = await this.requireOwned(sellerId, listingId);
    if (current.status !== 'DRAFT' && current.status !== 'HIDDEN') {
      throw new ConflictException(`A ${current.status.toLowerCase()} listing cannot be published`);
    }
    await this.users.requireSellerPickup(sellerId);
    if (current.images.length === 0) {
      throw new UnprocessableEntityException('Add at least one photo before you publish');
    }

    const listing = await this.prisma.listing.update({
      where: { id: listingId },
      data: { status: 'ACTIVE', publishedAt: current.publishedAt ?? new Date() },
      include: listingInclude,
    });
    return this.view(listing, sellerId, false);
  }

  async hide(sellerId: string, listingId: string): Promise<ListingView> {
    await this.setStatus(sellerId, listingId, ['ACTIVE', 'DRAFT'], 'HIDDEN');
    return this.getForSeller(sellerId, listingId);
  }

  /** Removes a listing from the marketplace. Kept in the database, so past orders still resolve. */
  async remove(sellerId: string, listingId: string): Promise<void> {
    await this.setStatus(sellerId, listingId, ['ACTIVE', 'DRAFT', 'HIDDEN'], 'REMOVED');
  }

  async addPhoto(sellerId: string, listingId: string, bytes: Buffer): Promise<ListingView> {
    const current = await this.requireOwned(sellerId, listingId);
    if (current.status === 'REMOVED' || current.status === 'SOLD') {
      throw new ConflictException('Photos cannot be added to this listing');
    }
    if (current.images.length >= MAX_PHOTOS) {
      throw new ConflictException(`A listing can have at most ${MAX_PHOTOS} photos`);
    }
    if (bytes.length > MAX_PHOTO_BYTES) {
      throw new BadRequestException('Photos must be 8 MB or smaller');
    }
    const signature = PHOTO_SIGNATURES.find((s) => s.matches(bytes));
    if (!signature) {
      throw new BadRequestException('Photos must be JPEG, PNG or WebP');
    }

    const storageKey = await this.storage.save(bytes, signature.extension);
    await this.prisma.listingImage.create({
      data: { listingId, storageKey, position: current.images.length },
    });
    return this.getForSeller(sellerId, listingId);
  }

  async removePhoto(sellerId: string, listingId: string, imageId: string): Promise<ListingView> {
    const current = await this.requireOwned(sellerId, listingId);
    const image = current.images.find((i) => i.id === imageId);
    if (!image) throw new NotFoundException('Photo not found');

    await this.prisma.listingImage.delete({ where: { id: imageId } });
    await this.storage.remove(image.storageKey);
    return this.getForSeller(sellerId, listingId);
  }

  /** A listing a visitor can open. Drafts, hidden and removed listings are only visible to their seller. */
  async getVisible(viewerId: string | undefined, listingId: string): Promise<ListingView> {
    const listing = await this.prisma.listing.findUnique({ where: { id: listingId }, include: listingInclude });
    if (!listing) throw new NotFoundException('Listing not found');
    const isOwner = viewerId === listing.sellerId;
    const publicStatus = listing.status === 'ACTIVE' || listing.status === 'RESERVED' || listing.status === 'SOLD';
    if (!publicStatus && !isOwner) throw new NotFoundException('Listing not found');
    return this.view(listing, viewerId, await this.isFavourited(viewerId, listingId));
  }

  async getForSeller(sellerId: string, listingId: string): Promise<ListingView> {
    const listing = await this.requireOwned(sellerId, listingId);
    return this.view(listing, sellerId, false);
  }

  async search(viewerId: string | undefined, query: SearchListingsDto): Promise<SearchResult> {
    const take = query.take ?? 20;
    const now = new Date();
    const where: Prisma.ListingWhereInput = {
      status: 'ACTIVE',
      state: query.state,
      featuredAt: query.section === 'featured' ? { not: null } : undefined,
      boostedUntil: query.section === 'boosted' ? { gt: now } : undefined,
      categoryId: query.categoryId,
      conditionId: query.conditionId,
      priceKobo: {
        gte: query.minPriceKobo === undefined ? undefined : BigInt(query.minPriceKobo),
        lte: query.maxPriceKobo === undefined ? undefined : BigInt(query.maxPriceKobo),
      },
    };
    if (query.q?.trim()) {
      const term = query.q.trim();
      where.OR = [
        { title: { contains: term, mode: 'insensitive' } },
        { description: { contains: term, mode: 'insensitive' } },
      ];
    }

    const orderBy: Prisma.ListingOrderByWithRelationInput[] =
      query.sort === 'price_asc'
        ? [{ priceKobo: 'asc' }, { id: 'asc' }]
        : query.sort === 'price_desc'
          ? [{ priceKobo: 'desc' }, { id: 'asc' }]
          : query.section === 'featured'
          ? [{ featuredAt: 'desc' }, { id: 'asc' }]
          : [{ publishedAt: 'desc' }, { id: 'asc' }];

    const rows = await this.prisma.listing.findMany({
      where,
      orderBy,
      take: take + 1,
      ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
      include: listingInclude,
    });
    const page = rows.slice(0, take);
    const favourites = await this.favouriteIds(viewerId, page.map((r) => r.id));

    return {
      items: page.map((listing) => this.view(listing, viewerId, favourites.has(listing.id))),
      nextCursor: rows.length > take ? page[page.length - 1]!.id : null,
    };
  }

  /** The seller's own listings in the given statuses, newest first. */
  async listMine(sellerId: string, statuses: ListingStatus[]): Promise<ListingView[]> {
    const rows = await this.prisma.listing.findMany({
      where: { sellerId, status: { in: statuses } },
      orderBy: { updatedAt: 'desc' },
      include: listingInclude,
    });
    return rows.map((listing) => this.view(listing, sellerId, false));
  }

  async favourite(userId: string, listingId: string): Promise<void> {
    await this.getVisible(userId, listingId);
    await this.prisma.favourite.upsert({
      where: { userId_listingId: { userId, listingId } },
      create: { userId, listingId },
      update: {},
    });
  }

  async unfavourite(userId: string, listingId: string): Promise<void> {
    await this.prisma.favourite.deleteMany({ where: { userId, listingId } });
  }

  async listFavourites(userId: string): Promise<ListingView[]> {
    const rows = await this.prisma.favourite.findMany({
      where: { userId, listing: { status: { in: ['ACTIVE', 'RESERVED', 'SOLD'] } } },
      orderBy: { createdAt: 'desc' },
      include: { listing: { include: listingInclude } },
    });
    return rows.map((row) => this.view(row.listing, userId, true));
  }

  private async setStatus(
    sellerId: string,
    listingId: string,
    from: ListingStatus[],
    to: ListingStatus,
  ): Promise<void> {
    const current = await this.requireOwned(sellerId, listingId);
    if (!from.includes(current.status)) {
      throw new ConflictException(`A ${current.status.toLowerCase()} listing cannot be changed to ${to.toLowerCase()}`);
    }
    await this.prisma.listing.update({ where: { id: listingId }, data: { status: to } });
  }

  private async requireOwned(sellerId: string, listingId: string) {
    const listing = await this.prisma.listing.findUnique({ where: { id: listingId }, include: listingInclude });
    if (!listing) throw new NotFoundException('Listing not found');
    if (listing.sellerId !== sellerId) throw new ForbiddenException('This listing belongs to another seller');
    return listing;
  }

  /** Foreign keys would fail with a 500. Check the catalogue ids first so the error names the field. */
  private async assertCatalogueRefs(input: CatalogueRefs): Promise<void> {
    const checks: [string, string | null | undefined, () => Promise<unknown>][] = [
      ['categoryId', input.categoryId, () => this.prisma.category.findUnique({ where: { id: input.categoryId! } })],
      ['conditionId', input.conditionId, () => this.prisma.condition.findUnique({ where: { id: input.conditionId! } })],
      ['brandId', input.brandId, () => this.prisma.brand.findUnique({ where: { id: input.brandId! } })],
      ['sizeId', input.sizeId, () => this.prisma.size.findUnique({ where: { id: input.sizeId! } })],
    ];
    for (const [field, value, lookup] of checks) {
      if (!value) continue;
      if (!(await lookup())) throw new BadRequestException(`${field} does not match a known option`);
    }
  }

  private async isFavourited(userId: string | undefined, listingId: string): Promise<boolean> {
    if (!userId) return false;
    return (await this.prisma.favourite.findUnique({ where: { userId_listingId: { userId, listingId } } })) !== null;
  }

  private async favouriteIds(userId: string | undefined, listingIds: string[]): Promise<Set<string>> {
    if (!userId || listingIds.length === 0) return new Set();
    const rows = await this.prisma.favourite.findMany({
      where: { userId, listingId: { in: listingIds } },
      select: { listingId: true },
    });
    return new Set(rows.map((r) => r.listingId));
  }

  private view(listing: Parameters<typeof toListingView>[0], viewerId: string | undefined, favourited: boolean) {
    return toListingView(listing, (key) => this.storage.urlFor(key), viewerId, favourited);
  }
}

