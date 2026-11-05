import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { DeliveryRegion } from '@prisma/client';
import { canTransitionOrder, type OrderStatus } from '@sokoni/domain';

import { PrismaService } from '../prisma/prisma.service.js';
import { lockOrder, moveOrder } from '../orders/order-transitions.js';
import { DAY_MS, currentPlatformRules } from '../orders/fee-rules.js';
import { ShipbubbleError } from './shipbubble.client.js';
import type { ShipbubbleAddress, ShipbubbleAddressRequest, ShipbubbleShipment } from './shipbubble.types.js';
import type { QuoteRequestDto } from './shipping.dto.js';
import { ShippingGateway } from './shipping.gateway.js';
import {
  PACKAGE_CATEGORY_ID,
  QUOTE_TTL_MS,
  SHIPBUBBLE_PROVIDER,
  formatAddressLine,
  isQuotePayload,
  nairaToKobo,
  orderStatusForShipment,
  parcelFor,
  pickupDateInLagos,
  toShipmentDetails,
  toShipmentTracking,
  toShippingOption,
  type QuotePayload,
  type SentShipment,
  type ShipmentDetails,
  type ShipmentTracking,
  type ShippingOption,
} from './shipping.mapper.js';

/** Long enough for Shipbubble's rate and label calls, which can be slow. Prisma's default is 5 seconds. */
const TRANSACTION_TIMEOUT_MS = 30_000;

@Injectable()
export class ShippingService {
  private readonly logger = new Logger(ShippingService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly shipping: ShippingGateway,
  ) {}

  /** Prices for one active listing, to one of the buyer's addresses, from every courier, cheapest first. */
  async getQuotes(buyerId: string, input: QuoteRequestDto): Promise<ShippingOption[]> {
    const listing = await this.prisma.listing.findUnique({
      where: { id: input.listingId },
      include: { seller: { include: { sellerProfile: { include: { pickupAddress: true } } } } },
    });
    if (!listing) throw new NotFoundException('Listing not found');
    // A reservation held by this buyer's own unpaid checkout still needs prices, so they can resume it.
    const ownHold =
      listing.status === 'RESERVED' &&
      (await this.prisma.order.count({ where: { listingId: listing.id, buyerId, status: 'PENDING_PAYMENT' } })) > 0;
    if (listing.status !== 'ACTIVE' && !ownHold) throw new ConflictException(unavailableMessage(listing.status));
    if (listing.sellerId === buyerId) throw new BadRequestException('You cannot buy your own listing');

    const pickup = listing.seller.sellerProfile?.pickupAddress;
    if (!pickup) throw new UnprocessableEntityException('Seller has not set a pickup address');
    if (!listing.seller.email) throw new UnprocessableEntityException('Seller needs an email address to ship');

    const delivery = await this.prisma.address.findUnique({ where: { id: input.deliveryAddressId } });
    if (!delivery || delivery.userId !== buyerId) throw new NotFoundException('Delivery address not found');
    const region = await this.serviceArea(delivery);

    const buyer = await this.prisma.user.findUnique({ where: { id: buyerId } });
    if (!buyer?.email) {
      throw new UnprocessableEntityException('Add an email address to your profile to get delivery prices');
    }

    const [sender, receiver] = await Promise.all([
      this.validateAddress({
        name: pickup.fullName,
        email: listing.seller.email,
        phone: pickup.phone,
        address: formatAddressLine(pickup),
      }),
      this.validateAddress({
        name: delivery.fullName,
        email: buyer.email,
        phone: delivery.phone,
        address: formatAddressLine(delivery),
      }),
    ]);

    const { weightKg, dimensionsCm } = parcelFor(listing);
    const rates = await this.shipbubbleCall(() =>
      this.shipping.fetchRates({
        sender_address_code: sender.address_code,
        reciever_address_code: receiver.address_code,
        pickup_date: pickupDateInLagos(),
        category_id: PACKAGE_CATEGORY_ID,
        package_items: [
          {
            name: listing.title,
            description: listing.title,
            unit_weight: weightKg,
            // Shipbubble takes the declared value in naira.
            unit_amount: Number(listing.priceKobo) / 100,
            quantity: 1,
          },
        ],
        package_dimension: dimensionsCm,
      }),
    );

    // A delivery region can limit the couriers it uses. Without a region every courier Shipbubble returns is offered.
    const couriers = region
      ? rates.couriers.filter((rate) => region.couriers.some((name) => normalise(name) === normalise(rate.courier_name)))
      : rates.couriers;
    if (couriers.length === 0) {
      throw new UnprocessableEntityException('No courier delivers to this address right now');
    }

    // One ShippingQuote row per courier. Each row carries the request token, so it can be booked later.
    const expiresAt = new Date(Date.now() + QUOTE_TTL_MS);
    const quotes = await this.prisma.$transaction(
      couriers.map((rate) => {
        const payload: QuotePayload = {
          requestToken: rates.request_token,
          serviceCode: rate.service_code,
          courierId: rate.courier_id,
        };
        return this.prisma.shippingQuote.create({
          data: {
            listingId: listing.id,
            buyerId,
            deliveryAddressId: delivery.id,
            courierId: rate.courier_id,
            courierName: rate.courier_name,
            // The region's base fee is the least a delivery to it costs. A courier quote above it stands.
            feeKobo: Math.max(nairaToKobo(rate.rate_card_amount ?? rate.total), Number(region?.baseFeeKobo ?? 0n)),
            etaText: rate.delivery_eta,
            expiresAt,
            providerPayload: payload,
          },
        });
      }),
    );

    return quotes.map(toShippingOption).sort((a, b) => a.feeKobo - b.feeKobo);
  }

  /**
   * Checks that Sokoni delivers to this address and returns its delivery region. Returns null while no regions are set
   * up, which keeps every address serviceable, as before regions existed.
   */
  private async serviceArea(address: { state: string; city: string; lga: string }): Promise<DeliveryRegion | null> {
    const regions = await this.prisma.deliveryRegion.findMany({ where: { active: true } });
    if (regions.length === 0) return null;

    const state = normalise(address.state);
    const region = regions.find((candidate) => candidate.states.some((name) => normalise(name) === state));
    if (!region) throw new UnprocessableEntityException(`We don't deliver to ${address.state} yet`);

    const stateNameMatch = { equals: address.state, mode: 'insensitive' as const };
    const closedState = await this.prisma.state.findFirst({ where: { active: false, name: stateNameMatch } });
    const closedCity = await this.prisma.city.findFirst({
      where: { active: false, name: { equals: address.city, mode: 'insensitive' }, state: { name: stateNameMatch } },
    });
    if (closedState || closedCity) throw new UnprocessableEntityException(`We don't deliver to ${closedCity?.name ?? address.state} yet`);

    const blockedArea = await this.prisma.area.findFirst({
      where: {
        deliverable: false,
        OR: [
          { name: { equals: address.city, mode: 'insensitive' } },
          { name: { equals: address.lga, mode: 'insensitive' } },
        ],
      },
    });
    if (blockedArea) throw new UnprocessableEntityException(`We don't deliver to ${blockedArea.name} yet`);
    return region;
  }

  /** The seller books the courier on the order's quote. The order moves to LABEL_CREATED. */
  async sendOrder(sellerId: string, orderId: string): Promise<SentShipment> {
    return this.prisma.$transaction(
      async (tx) => {
        const locked = await lockOrder(tx, orderId);
        if (!locked) throw new NotFoundException('Order not found');
        if (locked.sellerId !== sellerId) throw new ForbiddenException('Only the seller can send this order');

        const order = await tx.order.findUniqueOrThrow({
          where: { id: orderId },
          include: { shippingQuote: true, shipment: true },
        });
        if (order.shipment) throw new ConflictException('Order already has a shipment');
        if (!order.shippingQuote) throw new ConflictException('Order has no shipping quote');
        if (order.shippingQuote.expiresAt.getTime() <= Date.now()) {
          throw new ConflictException('Shipping quote has expired. Ask the buyer to choose delivery again.');
        }
        if (!canTransitionOrder(order.status, 'LABEL_CREATED')) {
          throw new ConflictException(`Order is ${order.status.toLowerCase().replace(/_/g, ' ')} and cannot be sent`);
        }
        if (!isQuotePayload(order.shippingQuote.providerPayload)) {
          throw new InternalServerErrorException('Stored shipping quote is malformed');
        }
        const quote = order.shippingQuote.providerPayload;

        const label = await this.shipbubbleCall(() =>
          this.shipping.createLabel({
            request_token: quote.requestToken,
            service_code: quote.serviceCode,
            courier_id: quote.courierId,
          }),
        );

        try {
          await tx.shipment.create({
            data: {
              orderId,
              provider: SHIPBUBBLE_PROVIDER,
              providerShipmentId: label.order_id,
              status: label.status,
            },
          });
          await moveOrder(
            tx,
            order,
            'LABEL_CREATED',
            { type: 'SELLER', id: sellerId },
            {},
            { provider: SHIPBUBBLE_PROVIDER, providerShipmentId: label.order_id },
          );
        } catch (error) {
          // Shipbubble has already booked the courier. Cancel that booking so no label is left unlinked.
          await this.shipping.cancelLabel(label.order_id).catch((cancelError: unknown) => {
            this.logger.error(`Could not cancel Shipbubble order ${label.order_id}: ${String(cancelError)}`);
          });
          throw error;
        }

        return {
          orderId,
          providerShipmentId: label.order_id,
          status: label.status,
          trackingUrl: label.tracking_url ?? null,
          shippingFeeKobo: nairaToKobo(label.payment.shipping_fee),
        };
      },
      { timeout: TRANSACTION_TIMEOUT_MS },
    );
  }

  async getShipmentDetails(actorId: string, orderId: string): Promise<ShipmentDetails> {
    await this.assertParticipant(actorId, orderId);
    const record = await this.syncShipment(orderId);
    return toShipmentDetails(orderId, record);
  }

  async getTracking(actorId: string, orderId: string): Promise<ShipmentTracking> {
    await this.assertParticipant(actorId, orderId);
    const record = await this.syncShipment(orderId);
    return toShipmentTracking(orderId, record);
  }

  /**
   * Reads the shipment from Shipbubble, copies status, tracking code and label onto our row, and moves the order
   * along when the courier reports progress. Safe to call repeatedly.
   */
  private async syncShipment(orderId: string): Promise<ShipbubbleShipment> {
    const shipment = await this.prisma.shipment.findUnique({ where: { orderId } });
    if (!shipment) throw new NotFoundException('No shipment for this order yet');

    const [record] = await this.shipbubbleCall(() => this.shipping.getShipments([shipment.providerShipmentId]));
    if (!record) throw new NotFoundException('Shipbubble has no record of this shipment');

    await this.prisma.$transaction(
      async (tx) => {
        await tx.shipment.update({
          where: { id: shipment.id },
          data: {
            status: record.status,
            trackingCode: record.courier?.tracking_code ?? shipment.trackingCode,
            labelUrl: record.waybill_document ?? shipment.labelUrl,
          },
        });

        const target = orderStatusForShipment(record.status);
        if (!target) return;
        const order = await lockOrder(tx, orderId);
        if (!order) return;
        const rules = await currentPlatformRules(tx);
        for (const step of pathTo(order.status as OrderStatus, target)) {
          const current = await tx.order.findUniqueOrThrow({ where: { id: orderId } });
          await moveOrder(
            tx,
            current,
            step,
            { type: 'PROVIDER' },
            step === 'DELIVERED' ? { autoConfirmAt: new Date(Date.now() + rules.autoConfirmDays * DAY_MS) } : {},
            { providerStatus: record.status },
          );
        }
      },
      { timeout: TRANSACTION_TIMEOUT_MS },
    );
    return record;
  }

  private async assertParticipant(actorId: string, orderId: string): Promise<void> {
    const order = await this.prisma.order.findUnique({ where: { id: orderId }, select: { buyerId: true, sellerId: true } });
    if (!order) throw new NotFoundException('Order not found');
    if (order.buyerId !== actorId && order.sellerId !== actorId) {
      throw new ForbiddenException('Only the buyer or seller can see this shipment');
    }
  }

  private validateAddress(input: ShipbubbleAddressRequest): Promise<ShipbubbleAddress> {
    return this.shipbubbleCall(() => this.shipping.validateAddress(input));
  }

  /** Provider 400 and 422 responses are bad input from the caller. Anything else means Shipbubble is at fault. */
  private async shipbubbleCall<T>(call: () => Promise<T>): Promise<T> {
    try {
      return await call();
    } catch (error) {
      if (error instanceof ShipbubbleError && (error.httpStatus === 400 || error.httpStatus === 422)) {
        throw new UnprocessableEntityException(error.message);
      }
      this.logger.error(`Shipbubble call failed: ${String(error)}`);
      throw new BadGatewayException('Shipping provider is unavailable, try again');
    }
  }
}

/**
 * The status steps to walk from `from` to `to`. A courier can skip a step (LABEL_CREATED straight to DELIVERED),
 * so we pass through IN_TRANSIT to keep the state machine honest. Returns [] when no path exists.
 */
function pathTo(from: OrderStatus, to: OrderStatus): OrderStatus[] {
  if (from === to) return [];
  if (canTransitionOrder(from, to)) return [to];
  if (from === 'LABEL_CREATED' && (to === 'DELIVERED' || to === 'OUT_FOR_DELIVERY' || to === 'DELIVERY_FAILED')) {
    return ['IN_TRANSIT', to];
  }
  return [];
}

function normalise(value: string): string {
  return value.trim().toLowerCase();
}

function unavailableMessage(status: string): string {
  if (status === 'RESERVED') {
    return 'Another buyer is completing checkout for this item. It becomes available again if their checkout is not finished.';
  }
  if (status === 'SOLD') return 'This item has already sold.';
  return 'This item is no longer for sale.';
}
