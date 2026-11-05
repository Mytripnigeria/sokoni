import { pageArgs, pageOf, type Page } from './paging.js';
import type { Prisma } from '@prisma/client';
import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InsufficientBalanceError, canTransitionOrder, type OrderStatus } from '@sokoni/domain';

import { LedgerService } from '../ledger/ledger.service.js';
import { OrdersService } from '../orders/orders.service.js';
import { lockOrder, moveOrder } from '../orders/order-transitions.js';
import { quoteFromOrder } from '../orders/order.quote.js';
import { PaymentGateway } from '../payments/payment.gateway.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { recordAudit } from './audit.js';
import type { AdminListQuery, ResolveDisputeDto } from './admin.dto.js';
import { orderInclude, csv, displayName, toAdminOrder, type AdminOrder } from './views.js';
import { humanize } from '../common/text.js';

/** Statuses for orders that are on their way to a buyer. The deliveries board shows these. */
export const SHIPPING_STATUSES = ['AWAITING_SHIPMENT', 'LABEL_CREATED', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERY_FAILED', 'RETURN_IN_PROGRESS'];

export interface AdminOrderDetail extends AdminOrder {
  buyerId: string;
  sellerId: string;
  events: { fromStatus: string | null; toStatus: string; actorType: string; at: string }[];
  payment: { status: string; txRef: string } | null;
  disputes: AdminDispute[];
  canCancel: boolean;
  canRefund: boolean;
  canResolveDispute: boolean;
}

export interface AdminDispute {
  id: string;
  orderId: string;
  openedBy: string;
  reason: string;
  status: string;
  openedAt: string;
  resolution: string | null;
}

export interface AdminTransaction {
  id: string;
  txRef: string;
  orderId: string;
  buyerName: string;
  amountKobo: number;
  status: string;
  createdAt: string;
}

type Actor = { id: string };

@Injectable()
export class AdminOrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService,
    private readonly orders: OrdersService,
    private readonly gateway: PaymentGateway,
  ) {}

  async listOrders(query: AdminListQuery, defaultStatuses?: string[]): Promise<Page<AdminOrder>> {
    const statuses = csv(query.status) ?? defaultStatuses;
    const search = query.q?.trim();
    const where: Prisma.OrderWhereInput = {
      status: statuses ? { in: statuses as OrderStatus[] } : undefined,
      ...(search
        ? {
            OR: [
              { id: { contains: search } },
              { listing: { title: { contains: search, mode: 'insensitive' } } },
              { buyer: { fullName: { contains: search, mode: 'insensitive' } } },
              { seller: { fullName: { contains: search, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };
    const args = pageArgs(query);
    const [orders, total] = await Promise.all([
      this.prisma.order.findMany({ where, include: orderInclude, orderBy: { createdAt: 'desc' }, skip: args.skip, take: args.take }),
      this.prisma.order.count({ where }),
    ]);
    return pageOf(orders.map(toAdminOrder), total, args);
  }

  async getOrder(id: string): Promise<AdminOrderDetail> {
    const order = await this.prisma.order.findUnique({
      where: { id },
      include: {
        ...orderInclude,
        events: { orderBy: { createdAt: 'asc' } },
        payment: true,
        disputes: { orderBy: { createdAt: 'desc' } },
      },
    });
    if (!order) throw new NotFoundException('Order not found');
    const disputes = order.disputes.map(toAdminDispute);
    return {
      ...toAdminOrder(order),
      buyerId: order.buyerId,
      sellerId: order.sellerId,
      events: order.events.map((event) => ({
        fromStatus: event.fromStatus,
        toStatus: event.toStatus,
        actorType: event.actorType,
        at: event.createdAt.toISOString(),
      })),
      payment: order.payment ? { status: order.payment.status, txRef: order.payment.txRef } : null,
      disputes,
      canCancel: order.status === 'PENDING_PAYMENT',
      canRefund: refundTarget(order.status as OrderStatus) !== null && order.payment?.status === 'SUCCESSFUL',
      canResolveDispute: disputes.some((dispute) => dispute.status === 'OPEN'),
    };
  }

  /** Cancels a checkout that was never paid. The item goes back on sale. */
  async cancelUnpaid(actor: Actor, id: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const order = await lockOrder(tx, id);
      if (!order) throw new NotFoundException('Order not found');
      if (order.status !== 'PENDING_PAYMENT') throw new ConflictException('Only an order that has not been paid can be cancelled. Refund a paid order instead.');
      await moveOrder(tx, order, 'CANCELLED', { type: 'ADMIN', id: actor.id }, { offer: { disconnect: true } });
      await tx.listing.update({ where: { id: order.listingId }, data: { status: 'ACTIVE' } });
      await recordAudit(tx, { actorId: actor.id, action: 'order.cancel', entityType: 'Order', entityId: id, label: `Order ${id}` });
    });
  }

  /**
   * Refunds a paid order in full. A disputed or failed delivery ends as REFUNDED. A paid order that has not shipped
   * ends as CANCELLED, since no courier has it yet. The provider refunds the buyer inside the same transaction, so a
   * provider failure leaves the order untouched.
   */
  async refund(actor: Actor, id: string, note?: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const order = await lockOrder(tx, id);
      if (!order) throw new NotFoundException('Order not found');
      const target = refundTarget(order.status as OrderStatus);
      if (!target) {
        throw new ConflictException(`An order that is ${humanize(order.status).toLowerCase()} cannot be refunded`);
      }
      const payment = await tx.payment.findUnique({ where: { orderId: id } });
      if (!payment || payment.status !== 'SUCCESSFUL' || !payment.providerTxId) {
        throw new ConflictException('Only an order the buyer has paid for can be refunded');
      }

      await this.gateway.refundCharge({
        providerTxId: payment.providerTxId,
        reference: `refund-${id}`,
        amountKobo: Number(order.buyerTotalKobo),
      });
      await this.ledger.recordRefund(tx, order.id, order.sellerId, quoteFromOrder(order));
      await moveOrder(tx, order, target, { type: 'ADMIN', id: actor.id }, {}, note ? { note } : undefined);
      await tx.payment.update({ where: { id: payment.id }, data: { status: 'REFUNDED' } });
      await tx.listing.update({ where: { id: order.listingId }, data: { status: 'ACTIVE' } });
      await tx.dispute.updateMany({
        where: { orderId: id, status: 'OPEN' },
        data: { status: 'RESOLVED_BUYER', resolution: note ?? 'Refunded', resolvedAt: new Date(), resolvedById: actor.id },
      });
      await recordAudit(tx, { actorId: actor.id, action: 'order.refund', entityType: 'Order', entityId: id, label: `Order ${id}`, details: { amountKobo: Number(order.buyerTotalKobo) } });
    });
  }

  async listDisputes(query: AdminListQuery): Promise<Page<AdminDispute>> {
    const statuses = csv(query.status);
    const where: Prisma.DisputeWhereInput = statuses ? { status: { in: statuses as never[] } } : {};
    const args = pageArgs(query);
    const [disputes, total] = await Promise.all([
      this.prisma.dispute.findMany({ where, orderBy: { createdAt: 'desc' }, skip: args.skip, take: args.take }),
      this.prisma.dispute.count({ where }),
    ]);
    return pageOf(disputes.map(toAdminDispute), total, args);
  }

  /**
   * Settles a dispute. BUYER refunds the buyer in full. SELLER completes the order and pays the seller. PARTIAL pays
   * the seller and refunds the buyer the amount given, taken from the seller's available earnings.
   */
  async resolveDispute(actor: Actor, id: string, input: ResolveDisputeDto): Promise<void> {
    const dispute = await this.prisma.dispute.findUnique({ where: { id } });
    if (!dispute) throw new NotFoundException('Dispute not found');
    if (dispute.status !== 'OPEN') throw new ConflictException('This dispute has already been resolved');

    if (input.resolution === 'BUYER') {
      await this.refund(actor, dispute.orderId, input.note);
      await recordAudit(this.prisma, { actorId: actor.id, action: 'dispute.resolve', entityType: 'Dispute', entityId: id, label: `Order ${dispute.orderId}`, details: { resolution: 'BUYER' } });
      return;
    }

    await this.prisma.$transaction(async (tx) => {
      const order = await lockOrder(tx, dispute.orderId);
      if (!order) throw new NotFoundException('Order not found');
      if (order.status !== 'DISPUTED') throw new ConflictException('This order is not in dispute');

      await this.orders.completeOrder(tx, order, { type: 'ADMIN', id: actor.id });

      if (input.resolution === 'PARTIAL') {
        const refundKobo = input.refundKobo;
        if (!refundKobo || refundKobo > Number(order.sellerEarningsKobo)) {
          throw new ConflictException('The partial refund cannot be more than what the seller earns from this sale');
        }
        const payment = await tx.payment.findUnique({ where: { orderId: order.id } });
        if (!payment?.providerTxId) throw new ConflictException('This order has no payment to refund');
        await this.gateway.refundCharge({ providerTxId: payment.providerTxId, reference: `partial-${dispute.id}`, amountKobo: refundKobo });
        try {
          await this.ledger.recordSellerRefund(tx, dispute.id, order.sellerId, refundKobo);
        } catch (error) {
          if (error instanceof InsufficientBalanceError) {
            throw new ConflictException('The seller does not have enough available balance for this partial refund yet');
          }
          throw error;
        }
      }

      await tx.dispute.update({
        where: { id },
        data: {
          status: input.resolution === 'SELLER' ? 'RESOLVED_SELLER' : 'RESOLVED_PARTIAL',
          resolution: input.note,
          resolvedAt: new Date(),
          resolvedById: actor.id,
        },
      });
      await recordAudit(tx, {
        actorId: actor.id,
        action: 'dispute.resolve',
        entityType: 'Dispute',
        entityId: id,
        label: `Order ${dispute.orderId}`,
        details: { resolution: input.resolution, refundKobo: input.refundKobo ?? null },
      });
    });
  }

  async deliveries(query: AdminListQuery): Promise<Page<AdminOrder>> {
    return this.listOrders(query, SHIPPING_STATUSES);
  }

  async transactions(query: AdminListQuery): Promise<Page<AdminTransaction>> {
    const statuses = csv(query.status);
    const search = query.q?.trim();
    const where: Prisma.PaymentWhereInput = {
      status: statuses ? { in: statuses as never[] } : undefined,
      ...(search ? { OR: [{ txRef: { contains: search } }, { orderId: { contains: search } }] } : {}),
    };
    const args = pageArgs(query);
    const [payments, total] = await Promise.all([
      this.prisma.payment.findMany({ where, include: { order: { include: { buyer: true } } }, orderBy: { createdAt: 'desc' }, skip: args.skip, take: args.take }),
      this.prisma.payment.count({ where }),
    ]);
    const items = payments.map((payment) => ({
      id: payment.id,
      txRef: payment.txRef,
      orderId: payment.orderId,
      buyerName: displayName(payment.order.buyer),
      amountKobo: Number(payment.amountKobo),
      status: payment.status,
      createdAt: payment.createdAt.toISOString(),
    }));
    return pageOf(items, total, args);
  }

}

/** Paid orders before a courier label exists are cancelled with a refund. Later, the order is refunded. */
const UNSHIPPED: OrderStatus[] = ['PAID', 'AWAITING_SHIPMENT'];

export function refundTarget(status: OrderStatus): 'REFUNDED' | 'CANCELLED' | null {
  if (canTransitionOrder(status, 'REFUNDED')) return 'REFUNDED';
  if (UNSHIPPED.includes(status) && canTransitionOrder(status, 'CANCELLED')) return 'CANCELLED';
  return null;
}

export function toAdminDispute(dispute: { id: string; orderId: string; openedBy: string; reason: string; status: string; resolution: string | null; createdAt: Date }): AdminDispute {
  return {
    id: dispute.id,
    orderId: dispute.orderId,
    openedBy: dispute.openedBy,
    reason: dispute.reason,
    status: dispute.status,
    openedAt: dispute.createdAt.toISOString(),
    resolution: dispute.resolution,
  };
}
