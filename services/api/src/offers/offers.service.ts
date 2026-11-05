import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';

import { PrismaService } from '../prisma/prisma.service.js';

export interface OfferView {
  id: string;
  listingId: string;
  listingTitle: string;
  listingPriceKobo: number;
  amountKobo: number;
  status: string;
  buyer: { id: string; name: string };
  hasOrder: boolean;
  createdAt: string;
}

const offerInclude = {
  listing: true,
  buyer: true,
  order: { select: { id: true } },
} satisfies Prisma.OfferInclude;

type OfferRecord = Prisma.OfferGetPayload<{ include: typeof offerInclude }>;

@Injectable()
export class OffersService {
  constructor(private readonly prisma: PrismaService) {}

  /** A buyer's price proposal. A new offer replaces the buyer's earlier pending offer on the same listing. */
  async makeOffer(buyerId: string, listingId: string, amountKobo: number): Promise<OfferView> {
    const offer = await this.prisma.$transaction(async (tx) => {
      const listing = await tx.listing.findUnique({ where: { id: listingId } });
      if (!listing || listing.status !== 'ACTIVE') throw new NotFoundException('This item is not open for offers');
      if (listing.sellerId === buyerId) throw new BadRequestException('You cannot make an offer on your own listing');
      if (BigInt(amountKobo) > listing.priceKobo) {
        throw new BadRequestException('An offer cannot be higher than the listed price');
      }

      await tx.offer.updateMany({
        where: { listingId, buyerId, status: 'PENDING' },
        data: { status: 'WITHDRAWN' },
      });
      return tx.offer.create({
        data: { listingId, buyerId, sellerId: listing.sellerId, amountKobo: BigInt(amountKobo) },
        include: offerInclude,
      });
    });
    return toOfferView(offer);
  }

  /** Every offer on one of the seller's listings, newest first. */
  async listForSeller(sellerId: string, listingId: string): Promise<OfferView[]> {
    const listing = await this.prisma.listing.findUnique({ where: { id: listingId } });
    if (!listing) throw new NotFoundException('Listing not found');
    if (listing.sellerId !== sellerId) throw new ForbiddenException('Only the seller can see offers on this listing');

    const offers = await this.prisma.offer.findMany({
      where: { listingId },
      orderBy: { createdAt: 'desc' },
      include: offerInclude,
    });
    return offers.map(toOfferView);
  }

  /** The buyer's own offers, across all listings. */
  async listForBuyer(buyerId: string): Promise<OfferView[]> {
    const offers = await this.prisma.offer.findMany({
      where: { buyerId },
      orderBy: { createdAt: 'desc' },
      include: offerInclude,
    });
    return offers.map(toOfferView);
  }

  /** Accepting fixes the price. Every other pending offer on the listing is declined. */
  async accept(sellerId: string, offerId: string): Promise<OfferView> {
    const offer = await this.prisma.$transaction(async (tx) => {
      const current = await this.requireOffer(tx, offerId);
      if (current.sellerId !== sellerId) throw new ForbiddenException('Only the seller can accept this offer');
      if (current.status !== 'PENDING') throw new ConflictException(`This offer is already ${current.status.toLowerCase()}`);
      if (current.listing.status !== 'ACTIVE') throw new ConflictException('This item is no longer available');

      await tx.offer.updateMany({
        where: { listingId: current.listingId, status: 'PENDING', NOT: { id: offerId } },
        data: { status: 'DECLINED' },
      });
      return tx.offer.update({ where: { id: offerId }, data: { status: 'ACCEPTED' }, include: offerInclude });
    });
    return toOfferView(offer);
  }

  async decline(sellerId: string, offerId: string): Promise<OfferView> {
    const offer = await this.prisma.$transaction(async (tx) => {
      const current = await this.requireOffer(tx, offerId);
      if (current.sellerId !== sellerId) throw new ForbiddenException('Only the seller can decline this offer');
      if (current.status !== 'PENDING') throw new ConflictException(`This offer is already ${current.status.toLowerCase()}`);
      return tx.offer.update({ where: { id: offerId }, data: { status: 'DECLINED' }, include: offerInclude });
    });
    return toOfferView(offer);
  }

  /** The buyer can withdraw a pending or accepted offer, as long as no order has been started from it. */
  async withdraw(buyerId: string, offerId: string): Promise<OfferView> {
    const offer = await this.prisma.$transaction(async (tx) => {
      const current = await this.requireOffer(tx, offerId);
      if (current.buyerId !== buyerId) throw new ForbiddenException('Only the buyer can withdraw this offer');
      if (current.status !== 'PENDING' && current.status !== 'ACCEPTED') {
        throw new ConflictException(`This offer is already ${current.status.toLowerCase()}`);
      }
      if (current.order) throw new ConflictException('An order has already been started from this offer');
      return tx.offer.update({ where: { id: offerId }, data: { status: 'WITHDRAWN' }, include: offerInclude });
    });
    return toOfferView(offer);
  }

  private async requireOffer(tx: Prisma.TransactionClient, offerId: string): Promise<OfferRecord> {
    const offer = await tx.offer.findUnique({ where: { id: offerId }, include: offerInclude });
    if (!offer) throw new NotFoundException('Offer not found');
    return offer;
  }
}

export function toOfferView(offer: OfferRecord): OfferView {
  return {
    id: offer.id,
    listingId: offer.listingId,
    listingTitle: offer.listing.title,
    listingPriceKobo: Number(offer.listing.priceKobo),
    amountKobo: Number(offer.amountKobo),
    status: offer.status,
    buyer: { id: offer.buyer.id, name: offer.buyer.fullName ?? offer.buyer.email ?? 'Sokoni buyer' },
    hasOrder: offer.order !== null,
    createdAt: offer.createdAt.toISOString(),
  };
}
