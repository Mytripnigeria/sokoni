import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
  Inject,
} from '@nestjs/common';
import type { Order, Prisma } from '@prisma/client';
import { quoteOrder, type OrderQuote } from '@sokoni/domain';

import { APP_CONFIG } from '../config/config.module.js';
import type { AppConfig } from '../config/config.js';
import { ImageStorage } from '../listings/image-storage.js';
import { LedgerService } from '../ledger/ledger.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { DAY_MS, currentFeeRules, currentPlatformRules } from './fee-rules.js';
import { lockListing, lockOrder, moveOrder } from './order-transitions.js';
import { quoteFromOrder } from './order.quote.js';
import { CreateOrderDto, ReviewDto, SetDeliveryDto } from './orders.dto.js';

/** An unpaid checkout holds the item for this long, then the item goes back on sale. */
export const CHECKOUT_HOLD_MS = 30 * 60 * 1000;
const SWEEP_INTERVAL_MS = 60 * 1000;
/** Seller earnings are only chased for orders completed this recently. Older ones are settled already. */
const RELEASE_WINDOW_MS = 30 * DAY_MS;

const orderInclude = {
  listing: { include: { images: { orderBy: { position: 'asc' }, take: 1 } } },
  buyer: true,
  seller: true,
  deliveryAddress: true,
  shippingQuote: true,
  shipment: true,
  payment: true,
  review: true,
} satisfies Prisma.OrderInclude;

type OrderRecord = Prisma.OrderGetPayload<{ include: typeof orderInclude }>;

export interface OrderSummaryView {
  id: string;
  status: string;
  role: 'buyer' | 'seller';
  listing: { id: string; title: string; imageUrl: string | null };
  counterparty: { id: string; name: string };
  itemPriceKobo: number;
  deliveryFeeKobo: number;
  buyerTotalKobo: number;
  sellerEarningsKobo: number;
  shipmentStatus: string | null;
  createdAt: string;
}

export interface OrderDetailView extends OrderSummaryView {
  buyerProtectionFeeKobo: number;
  sellerCommissionKobo: number;
  deliveryAddress: { fullName: string; phone: string; line: string } | null;
  shippingQuote: { id: string; courierName: string; etaText: string | null; feeKobo: number } | null;
  shipment: { status: string; trackingCode: string | null } | null;
  paymentStatus: string | null;
  review: { rating: number; comment: string | null } | null;
  paidAt: string | null;
  completedAt: string | null;
  autoConfirmAt: string | null;
  events: { fromStatus: string | null; toStatus: string; at: string }[];
}

@Injectable()
export class OrdersService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(OrdersService.name);
  private sweepTimer: NodeJS.Timeout | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService,
    private readonly storage: ImageStorage,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  onModuleInit(): void {
    if (this.config.jobsEnabled) {
      this.sweepTimer = setInterval(() => {
        this.sweep()
          .then(() => this.releaseDueEarnings())
          .catch((error: unknown) => this.logger.error(`Order sweep failed: ${String(error)}`));
      }, SWEEP_INTERVAL_MS);
      this.sweepTimer.unref();
    }
  }

  onModuleDestroy(): void {
    if (this.sweepTimer) clearInterval(this.sweepTimer);
  }

  /**
   * Starts a checkout at the listed price, or at the accepted offer's price. The item is reserved for the buyer
   * until they pay or the hold runs out.
   */
  async createOrder(buyerId: string, input: CreateOrderDto): Promise<OrderDetailView> {
    const orderId = await this.prisma.$transaction(async (tx) => {
      await lockListing(tx, input.listingId);
      const listing = await tx.listing.findUnique({ where: { id: input.listingId } });
      if (!listing) throw new NotFoundException('Listing not found');
      if (listing.sellerId === buyerId) throw new BadRequestException('You cannot buy your own listing');

      // The buyer left checkout and came back. Resume their unpaid order rather than fail on the reservation it holds.
      const unpaid = await tx.order.findFirst({
        where: { listingId: listing.id, buyerId, status: 'PENDING_PAYMENT' },
        select: { id: true },
      });
      if (unpaid) return unpaid.id;

      if (listing.status !== 'ACTIVE') throw new ConflictException('This item is no longer available');

      let itemPrice = Number(listing.priceKobo);
      let offerId: string | null = null;
      if (input.offerId) {
        const offer = await tx.offer.findUnique({ where: { id: input.offerId }, include: { order: true } });
        if (!offer || offer.listingId !== listing.id) throw new NotFoundException('Offer not found');
        if (offer.buyerId !== buyerId) throw new ForbiddenException('This offer belongs to another buyer');
        if (offer.status !== 'ACCEPTED') throw new ConflictException('Only an accepted offer can be bought at');
        if (offer.order) throw new ConflictException('An order has already been started from this offer');
        itemPrice = Number(offer.amountKobo);
        offerId = offer.id;
      }

      const rules = await currentFeeRules(tx);
      const quote = quoteOrder(itemPrice, 0, rules);
      const order = await tx.order.create({
        data: {
          buyerId,
          sellerId: listing.sellerId,
          listingId: listing.id,
          offerId,
          status: 'PENDING_PAYMENT',
          ...quoteColumns(quote),
        },
      });
      await tx.orderEvent.create({
        data: { orderId: order.id, fromStatus: null, toStatus: 'PENDING_PAYMENT', actorType: 'BUYER', actorId: buyerId },
      });
      await tx.listing.update({ where: { id: listing.id }, data: { status: 'RESERVED' } });
      return order.id;
    });
    return this.getDetail(buyerId, orderId);
  }

  /** The buyer picks one of the courier quotes. Totals are recalculated with the delivery fee included. */
  async setDelivery(buyerId: string, orderId: string, input: SetDeliveryDto): Promise<OrderDetailView> {
    await this.prisma.$transaction(async (tx) => {
      const order = await lockOrder(tx, orderId);
      if (!order) throw new NotFoundException('Order not found');
      if (order.buyerId !== buyerId) throw new ForbiddenException('Only the buyer can choose delivery');
      if (order.status !== 'PENDING_PAYMENT') {
        throw new ConflictException('Delivery can only be changed before payment');
      }

      const quote = await tx.shippingQuote.findUnique({ where: { id: input.shippingQuoteId } });
      if (!quote || quote.listingId !== order.listingId || quote.buyerId !== buyerId) {
        throw new NotFoundException('Delivery option not found for this order');
      }
      if (quote.expiresAt.getTime() <= Date.now()) {
        throw new ConflictException('This delivery price has expired. Get new prices.');
      }

      const rules = await currentFeeRules(tx);
      const priced = quoteOrder(Number(order.itemPriceKobo), Number(quote.feeKobo), rules);
      await tx.order.update({
        where: { id: order.id },
        data: {
          deliveryAddressId: quote.deliveryAddressId,
          shippingQuoteId: quote.id,
          ...quoteColumns(priced),
        },
      });
    });
    return this.getDetail(buyerId, orderId);
  }

  async cancel(buyerId: string, orderId: string): Promise<OrderDetailView> {
    await this.prisma.$transaction(async (tx) => {
      const order = await lockOrder(tx, orderId);
      if (!order) throw new NotFoundException('Order not found');
      if (order.buyerId !== buyerId) throw new ForbiddenException('Only the buyer can cancel this order');
      await this.cancelUnpaid(tx, order, { type: 'BUYER', id: buyerId });
    });
    return this.getDetail(buyerId, orderId);
  }

  /** The buyer confirms they have the item. This releases the seller's money. */
  async confirmDelivery(buyerId: string, orderId: string): Promise<OrderDetailView> {
    await this.prisma.$transaction(async (tx) => {
      const order = await lockOrder(tx, orderId);
      if (!order) throw new NotFoundException('Order not found');
      if (order.buyerId !== buyerId) throw new ForbiddenException('Only the buyer can confirm delivery');
      await this.completeOrder(tx, order, { type: 'BUYER', id: buyerId });
    });
    return this.getDetail(buyerId, orderId);
  }

  async review(buyerId: string, orderId: string, input: ReviewDto): Promise<OrderDetailView> {
    const order = await this.prisma.order.findUnique({ where: { id: orderId }, include: { review: true } });
    if (!order) throw new NotFoundException('Order not found');
    if (order.buyerId !== buyerId) throw new ForbiddenException('Only the buyer can review this order');
    if (order.status !== 'COMPLETED') throw new ConflictException('You can review an order after it completes');
    if (order.review) throw new ConflictException('You have already reviewed this order');

    await this.prisma.review.create({
      data: {
        orderId,
        reviewerId: buyerId,
        revieweeId: order.sellerId,
        rating: input.rating,
        comment: input.comment || null,
      },
    });
    return this.getDetail(buyerId, orderId);
  }

  async listFor(userId: string, role: 'buyer' | 'seller'): Promise<OrderSummaryView[]> {
    const orders = await this.prisma.order.findMany({
      where: role === 'buyer' ? { buyerId: userId } : { sellerId: userId },
      orderBy: { createdAt: 'desc' },
      include: orderInclude,
    });
    return orders.map((order) => this.toSummary(order, role));
  }

  async getDetail(userId: string, orderId: string): Promise<OrderDetailView> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { ...orderInclude, events: { orderBy: { createdAt: 'asc' } } },
    });
    if (!order) throw new NotFoundException('Order not found');
    if (order.buyerId !== userId && order.sellerId !== userId) {
      throw new ForbiddenException('You are not part of this order');
    }
    const role = order.buyerId === userId ? 'buyer' : 'seller';
    return {
      ...this.toSummary(order, role),
      buyerProtectionFeeKobo: Number(order.buyerProtectionFeeKobo),
      sellerCommissionKobo: Number(order.sellerCommissionKobo),
      deliveryAddress: order.deliveryAddress
        ? {
            fullName: order.deliveryAddress.fullName,
            phone: order.deliveryAddress.phone,
            line: [order.deliveryAddress.street, order.deliveryAddress.lga, order.deliveryAddress.city, order.deliveryAddress.state].join(', '),
          }
        : null,
      shippingQuote: order.shippingQuote
        ? {
            id: order.shippingQuote.id,
            courierName: order.shippingQuote.courierName,
            etaText: order.shippingQuote.etaText,
            feeKobo: Number(order.shippingQuote.feeKobo),
          }
        : null,
      shipment: order.shipment ? { status: order.shipment.status, trackingCode: order.shipment.trackingCode } : null,
      paymentStatus: order.payment?.status ?? null,
      review: order.review ? { rating: order.review.rating, comment: order.review.comment } : null,
      paidAt: order.paidAt?.toISOString() ?? null,
      completedAt: order.completedAt?.toISOString() ?? null,
      autoConfirmAt: order.autoConfirmAt?.toISOString() ?? null,
      events: order.events.map((event) => ({
        fromStatus: event.fromStatus,
        toStatus: event.toStatus,
        at: event.createdAt.toISOString(),
      })),
    };
  }

  /** Background sweep: releases stale checkouts and completes deliveries whose buyer window has passed. */
  async sweep(now = new Date()): Promise<{ cancelled: number; completed: number }> {
    const stale = await this.prisma.order.findMany({
      where: {
        status: 'PENDING_PAYMENT',
        createdAt: { lt: new Date(now.getTime() - CHECKOUT_HOLD_MS) },
      },
      select: { id: true },
    });
    let cancelled = 0;
    for (const { id } of stale) {
      const done = await this.prisma.$transaction(async (tx) => {
        const order = await lockOrder(tx, id);
        if (!order || order.status !== 'PENDING_PAYMENT') return false;
        const payment = await tx.payment.findUnique({ where: { orderId: id } });
        if (payment?.status === 'SUCCESSFUL') return false;
        await this.cancelUnpaid(tx, order, { type: 'SYSTEM' });
        return true;
      });
      if (done) cancelled += 1;
    }

    const due = await this.prisma.order.findMany({
      where: { status: 'DELIVERED', autoConfirmAt: { lte: now } },
      select: { id: true },
    });
    let completed = 0;
    for (const { id } of due) {
      const done = await this.prisma.$transaction(async (tx) => {
        const order = await lockOrder(tx, id);
        if (!order || order.status !== 'DELIVERED') return false;
        await this.completeOrder(tx, order, { type: 'SYSTEM' });
        return true;
      });
      if (done) completed += 1;
    }
    return { cancelled, completed };
  }

  private async cancelUnpaid(tx: Prisma.TransactionClient, order: Order, actor: { type: 'BUYER' | 'SYSTEM'; id?: string }) {
    // Clearing offerId frees the accepted offer. The unique constraint would otherwise block a second checkout.
    await moveOrder(tx, order, 'CANCELLED', actor, { offer: { disconnect: true } });
    await tx.listing.update({ where: { id: order.listingId }, data: { status: 'ACTIVE' } });
  }

  /**
   * Completes the order. The item price leaves the seller's held balance and their earnings go into the payout hold.
   * With no hold set they are released at once. Callers hold the order row lock.
   */
  async completeOrder(tx: Prisma.TransactionClient, order: Order, actor: { type: 'BUYER' | 'SYSTEM' | 'ADMIN'; id?: string }) {
    if (order.status !== 'DELIVERED' && order.status !== 'DISPUTED') {
      throw new ConflictException('The item has to be delivered before the order can be completed');
    }
    const completedAt = new Date();
    const rules = await currentPlatformRules(tx);
    const quote = quoteFromOrder(order);
    await this.ledger.recordCompletion(tx, order.id, order.sellerId, quote);
    if (rules.payoutHoldDays === 0) {
      await this.ledger.releaseEarnings(tx, order.id, order.sellerId, quote.sellerEarnings);
    }
    await moveOrder(tx, order, 'COMPLETED', actor, { completedAt, autoConfirmAt: null });
    await tx.listing.update({ where: { id: order.listingId }, data: { status: 'SOLD' } });
  }

  /** Moves seller earnings out of the payout hold once the hold has passed. Each order is released once. */
  async releaseDueEarnings(now = new Date()): Promise<number> {
    const rules = await currentPlatformRules(this.prisma);
    const due = await this.prisma.order.findMany({
      where: {
        status: 'COMPLETED',
        completedAt: {
          lte: new Date(now.getTime() - rules.payoutHoldDays * DAY_MS),
          gte: new Date(now.getTime() - RELEASE_WINDOW_MS),
        },
      },
      select: { id: true, sellerId: true, sellerEarningsKobo: true },
      take: 200,
    });
    let released = 0;
    for (const row of due) {
      const posted = await this.prisma.$transaction(async (tx) => {
        await lockOrder(tx, row.id);
        return this.ledger.releaseEarnings(tx, row.id, row.sellerId, Number(row.sellerEarningsKobo));
      });
      if (posted) released += 1;
    }
    return released;
  }

  private toSummary(order: OrderRecord, role: 'buyer' | 'seller'): OrderSummaryView {
    const counterparty = role === 'buyer' ? order.seller : order.buyer;
    const cover = order.listing.images[0];
    return {
      id: order.id,
      status: order.status,
      role,
      listing: {
        id: order.listing.id,
        title: order.listing.title,
        imageUrl: cover ? this.storage.urlFor(cover.storageKey) : null,
      },
      counterparty: {
        id: counterparty.id,
        name: counterparty.fullName ?? counterparty.email ?? 'Sokoni user',
      },
      itemPriceKobo: Number(order.itemPriceKobo),
      deliveryFeeKobo: Number(order.deliveryFeeKobo),
      buyerTotalKobo: Number(order.buyerTotalKobo),
      sellerEarningsKobo: Number(order.sellerEarningsKobo),
      shipmentStatus: order.shipment?.status ?? null,
      createdAt: order.createdAt.toISOString(),
    };
  }
}

function quoteColumns(quote: OrderQuote) {
  return {
    itemPriceKobo: BigInt(quote.itemPrice),
    deliveryFeeKobo: BigInt(quote.deliveryFee),
    buyerProtectionFeeKobo: BigInt(quote.buyerProtectionFee),
    buyerTotalKobo: BigInt(quote.buyerTotal),
    sellerCommissionKobo: BigInt(quote.sellerCommission),
    sellerEarningsKobo: BigInt(quote.sellerEarnings),
  };
}
