import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { APP_CONFIG } from '../config/config.module.js';
import type { AppConfig } from '../config/config.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { LedgerService } from '../ledger/ledger.service.js';
import { BoostsService, type BoostConfirmation } from '../boosts/boosts.service.js';
import { isBoostReference } from '../boosts/boost-plans.js';
import { lockOrder, moveOrder } from '../orders/order-transitions.js';
import { DAY_MS, currentPlatformRules } from '../orders/fee-rules.js';
import { quoteFromOrder } from '../orders/order.quote.js';
import { PaymentGateway, PaymentProviderRejectedError, type VerifiedCharge } from './payment.gateway.js';

export interface CheckoutPayment {
  txRef: string;
  paymentLink: string;
  amountKobo: number;
  mode: 'mock' | 'live';
}

export interface ChargeConfirmation {
  orderId: string;
  alreadyProcessed: boolean;
}

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly gateway: PaymentGateway,
    private readonly ledger: LedgerService,
    private readonly boosts: BoostsService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  /**
   * Starts payment for an order that has a delivery option. The amount is the order's buyer total, so the buyer
   * pays exactly what checkout showed.
   */
  async startCheckout(buyerId: string, orderId: string): Promise<CheckoutPayment> {
    const order = await this.prisma.order.findUnique({ where: { id: orderId } });
    if (!order) throw new NotFoundException('Order not found');
    if (order.buyerId !== buyerId) throw new ForbiddenException('Only the buyer can pay for this order');
    if (order.status !== 'PENDING_PAYMENT') {
      throw new ConflictException(`This order is ${order.status.toLowerCase().replace(/_/g, ' ')} and cannot be paid`);
    }
    if (!order.shippingQuoteId) throw new UnprocessableEntityException('Choose a delivery option before you pay');

    const buyer = await this.prisma.user.findUniqueOrThrow({ where: { id: buyerId } });
    if (!buyer.email) throw new UnprocessableEntityException('Add an email address to your profile before paying');

    const existing = await this.prisma.payment.findUnique({ where: { orderId } });
    if (existing?.status === 'SUCCESSFUL') throw new ConflictException('This order is already paid');

    const amountKobo = Number(order.buyerTotalKobo);
    // A new reference every time the previous attempt failed, so the provider never sees a reused tx_ref.
    const txRef = existing && existing.status === 'PENDING' ? existing.txRef : `SKN-${orderId}-${Date.now()}`;

    const { link } = await this.gateway.initializeCharge({
      txRef,
      amountKobo,
      email: buyer.email,
      name: buyer.fullName ?? buyer.email,
      phone: buyer.phone,
      redirectUrl: this.config.paymentRedirectUrl,
      description: `Order ${orderId}`,
    });

    await this.prisma.payment.upsert({
      where: { orderId },
      create: { orderId, txRef, amountKobo: BigInt(amountKobo), status: 'PENDING' },
      update: { txRef, amountKobo: BigInt(amountKobo), status: 'PENDING' },
    });

    return { txRef, paymentLink: link, amountKobo, mode: this.config.mockPayments ? 'mock' : 'live' };
  }

  /**
   * Records a verified successful charge. Moves the order to PAID, then AWAITING_SHIPMENT, and posts the ledger
   * entries. Idempotent: a second call for the same charge does nothing.
   */
  async confirmCharge(charge: Pick<VerifiedCharge, 'txRef' | 'providerTxId' | 'amountKobo' | 'currency'>, raw: unknown): Promise<ChargeConfirmation> {
    const result = await this.prisma.$transaction(async (tx) => {
      const payment = await tx.payment.findUnique({ where: { txRef: charge.txRef } });
      if (!payment) throw new NotFoundException(`No payment for reference ${charge.txRef}`);

      const order = await lockOrder(tx, payment.orderId);
      if (!order) throw new NotFoundException('Order not found');

      if (payment.status === 'SUCCESSFUL') {
        return { orderId: order.id, alreadyProcessed: true };
      }
      if (charge.currency !== 'NGN' || charge.amountKobo !== Number(payment.amountKobo)) {
        // Returned, not thrown, so the FAILED status is committed. A throw would roll it back.
        await tx.payment.update({ where: { id: payment.id }, data: { status: 'FAILED', rawPayload: raw as object } });
        return { mismatch: true as const, orderId: order.id, alreadyProcessed: false };
      }

      await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: 'SUCCESSFUL',
          providerTxId: charge.providerTxId,
          verifiedAt: new Date(),
          rawPayload: raw as object,
        },
      });

      if (order.status !== 'PENDING_PAYMENT') {
        // Only reachable if the buyer cancelled while the charge was in flight. The money is in, so ops must refund it.
        await tx.orderEvent.create({
          data: {
            orderId: order.id,
            fromStatus: order.status,
            toStatus: order.status,
            actorType: 'SYSTEM',
            metadata: { needsRefund: true, txRef: charge.txRef, providerTxId: charge.providerTxId },
          },
        });
        this.logger.error(`Order ${order.id} is ${order.status} but payment ${charge.txRef} succeeded. Refund needed.`);
        return { orderId: order.id, alreadyProcessed: false };
      }

      const paidAt = new Date();
      const rules = await currentPlatformRules(tx);
      await moveOrder(
        tx,
        order,
        'PAID',
        { type: 'PROVIDER' },
        { paidAt, shipByAt: new Date(paidAt.getTime() + rules.shipByDays * DAY_MS) },
        { txRef: charge.txRef },
      );
      await moveOrder(tx, { id: order.id, status: 'PAID' }, 'AWAITING_SHIPMENT', { type: 'SYSTEM' });
      await this.ledger.recordPayment(tx, order.id, order.sellerId, quoteFromOrder(order));

      return { orderId: order.id, alreadyProcessed: false };
    });

    if ('mismatch' in result) {
      this.logger.error(`Charge ${charge.txRef} amount mismatch: got ${charge.amountKobo} ${charge.currency}`);
      throw new BadRequestException('Amount paid does not match the order total');
    }
    return result;
  }

  /**
   * Routes a verified charge to the order or advert boost it pays for. Webhooks and dev completion both come through
   * here, so a boost and an order share one verify-then-confirm path.
   */
  confirmProviderCharge(
    charge: Pick<VerifiedCharge, 'txRef' | 'providerTxId' | 'amountKobo' | 'currency'>,
    raw: unknown,
  ): Promise<ChargeConfirmation | BoostConfirmation> {
    return isBoostReference(charge.txRef) ? this.boosts.confirmCharge(charge) : this.confirmCharge(charge, raw);
  }

  /** Dev only. Completes a mock charge as if the provider had confirmed it. */
  async completeMockCharge(txRef: string): Promise<ChargeConfirmation | BoostConfirmation> {
    if (!isBoostReference(txRef)) {
      const payment = await this.prisma.payment.findUnique({ where: { txRef } });
      if (!payment) throw new NotFoundException(`No payment for reference ${txRef}`);
    }
    const providerTxId = `mock-charge-${txRef}`;
    const verified = await this.verifyWithProvider(providerTxId, txRef);
    if (!verified) throw new ConflictException(`Charge ${txRef} is not known to the mock gateway`);
    return this.confirmProviderCharge(verified, { mock: true });
  }

  /** Re-reads a charge from the provider. Webhooks are only a prompt. This is the source of truth. */
  async verifyWithProvider(providerTxId: string, expectedTxRef: string): Promise<VerifiedCharge | null> {
    try {
      const verified = await this.gateway.verifyCharge(providerTxId);
      return verified.txRef === expectedTxRef && verified.status === 'successful' ? verified : null;
    } catch (error) {
      if (error instanceof PaymentProviderRejectedError) return null;
      throw error;
    }
  }
}
