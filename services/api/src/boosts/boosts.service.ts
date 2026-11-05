import { randomUUID } from 'node:crypto';

import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { BoostPurchase, PaymentStatus } from '@prisma/client';
import { accounts } from '@sokoni/domain';

import { APP_CONFIG } from '../config/config.module.js';
import type { AppConfig } from '../config/config.js';
import { LedgerService } from '../ledger/ledger.service.js';
import { DAY_MS } from '../orders/fee-rules.js';
import { lockListing } from '../orders/order-transitions.js';
import { PaymentGateway, type VerifiedCharge } from '../payments/payment.gateway.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { BOOST_TX_PREFIX, findBoostPlan, type BoostPlanId } from './boost-plans.js';

export interface BoostCheckout {
  boostId: string;
  txRef: string;
  paymentLink: string;
  amountKobo: number;
  mode: 'mock' | 'live';
}

export interface BoostView {
  id: string;
  listingId: string;
  plan: string;
  days: number;
  amountKobo: number;
  status: PaymentStatus;
  startsAt: Date | null;
  endsAt: Date | null;
}

export interface BoostConfirmation {
  boostId: string;
  listingId: string;
  endsAt: Date | null;
  alreadyProcessed: boolean;
}

@Injectable()
export class BoostsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly gateway: PaymentGateway,
    private readonly ledger: LedgerService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  /**
   * Starts payment for a boost. The advert must be live. Each call makes a new boost with its own reference, so a
   * failed attempt never reuses a provider reference. Boosting an advert that is already boosted adds the new days
   * after the current boost ends.
   */
  async start(sellerId: string, listingId: string, planId: BoostPlanId): Promise<BoostCheckout> {
    const listing = await this.prisma.listing.findUnique({ where: { id: listingId } });
    if (!listing) throw new NotFoundException('Advert not found');
    if (listing.sellerId !== sellerId) throw new ForbiddenException('Only the seller can boost this advert');
    if (listing.status !== 'ACTIVE') {
      throw new ConflictException('Only live adverts can be boosted. Publish the advert first.');
    }

    const plan = findBoostPlan(planId);
    if (!plan) throw new BadRequestException('Unknown boost plan');

    const seller = await this.prisma.user.findUniqueOrThrow({ where: { id: sellerId } });
    if (!seller.email) throw new UnprocessableEntityException('Add an email address to your profile before paying');

    const txRef = `${BOOST_TX_PREFIX}${randomUUID()}`;
    const boost = await this.prisma.boostPurchase.create({
      data: {
        listingId,
        sellerId,
        plan: plan.id,
        days: plan.days,
        amountKobo: BigInt(plan.priceKobo),
        txRef,
      },
    });

    const { link } = await this.gateway.initializeCharge({
      txRef,
      amountKobo: plan.priceKobo,
      email: seller.email,
      name: seller.fullName ?? seller.email,
      phone: seller.phone,
      redirectUrl: this.config.paymentRedirectUrl,
      description: `${plan.name} boost for advert ${listingId}`,
    });

    return {
      boostId: boost.id,
      txRef,
      paymentLink: link,
      amountKobo: plan.priceKobo,
      mode: this.config.mockPayments ? 'mock' : 'live',
    };
  }

  /** Status of one boost, for the payment screen to poll. Only the seller who bought it can read it. */
  async status(sellerId: string, boostId: string): Promise<BoostView> {
    const boost = await this.prisma.boostPurchase.findUnique({ where: { id: boostId } });
    if (!boost) throw new NotFoundException('Boost not found');
    if (boost.sellerId !== sellerId) throw new ForbiddenException('Only the seller can view this boost');
    return this.view(boost);
  }

  /**
   * Records a verified boost charge. Extends the advert's boost and posts the platform revenue. Idempotent: the
   * same charge confirmed twice changes nothing.
   */
  async confirmCharge(charge: Pick<VerifiedCharge, 'txRef' | 'providerTxId' | 'amountKobo' | 'currency'>): Promise<BoostConfirmation> {
    const result = await this.prisma.$transaction(async (tx) => {
      const found = await tx.boostPurchase.findUnique({ where: { txRef: charge.txRef }, select: { id: true, listingId: true } });
      if (!found) throw new NotFoundException(`No boost for reference ${charge.txRef}`);

      // Serialises concurrent boosts on one advert so their added days stack instead of overwriting each other.
      await lockListing(tx, found.listingId);
      const boost = await tx.boostPurchase.findUniqueOrThrow({ where: { id: found.id } });

      if (boost.status === 'SUCCESSFUL') {
        return { boostId: boost.id, listingId: boost.listingId, endsAt: boost.endsAt, alreadyProcessed: true, mismatch: false };
      }
      if (charge.currency !== 'NGN' || charge.amountKobo !== Number(boost.amountKobo)) {
        // Returned, not thrown, so the FAILED status is committed. A throw would roll it back.
        await tx.boostPurchase.update({
          where: { id: boost.id },
          data: { status: 'FAILED', providerTxId: charge.providerTxId },
        });
        return { boostId: boost.id, listingId: boost.listingId, endsAt: null, alreadyProcessed: false, mismatch: true };
      }

      const listing = await tx.listing.findUniqueOrThrow({ where: { id: boost.listingId } });
      const now = new Date();
      const startsAt = listing.boostedUntil && listing.boostedUntil > now ? listing.boostedUntil : now;
      const endsAt = new Date(startsAt.getTime() + boost.days * DAY_MS);

      await tx.listing.update({ where: { id: listing.id }, data: { boostedUntil: endsAt } });
      await tx.boostPurchase.update({
        where: { id: boost.id },
        data: { status: 'SUCCESSFUL', providerTxId: charge.providerTxId, startsAt, endsAt },
      });
      await this.ledger.post(tx, {
        key: `boost:${boost.id}:payment`,
        description: `${boost.plan} boost for advert ${listing.id}`,
        entries: [
          { account: accounts.cash, side: 'debit', amount: Number(boost.amountKobo) },
          { account: accounts.revenue, side: 'credit', amount: Number(boost.amountKobo) },
        ],
      });

      return { boostId: boost.id, listingId: listing.id, endsAt, alreadyProcessed: false, mismatch: false };
    });

    if (result.mismatch) {
      throw new BadRequestException('Amount paid does not match the boost price');
    }
    const { mismatch: _mismatch, ...confirmation } = result;
    return confirmation;
  }

  private view(boost: BoostPurchase): BoostView {
    return {
      id: boost.id,
      listingId: boost.listingId,
      plan: boost.plan,
      days: boost.days,
      amountKobo: Number(boost.amountKobo),
      status: boost.status,
      startsAt: boost.startsAt,
      endsAt: boost.endsAt,
    };
  }
}
