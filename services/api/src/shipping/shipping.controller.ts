import { Body, Controller, Get, Param, Post } from '@nestjs/common';

import { CurrentUserId } from '../common/current-user.decorator.js';
import { QuoteRequestDto } from './shipping.dto.js';
import { ShippingService } from './shipping.service.js';
import type { SentShipment, ShipmentDetails, ShipmentTracking, ShippingOption } from './shipping.mapper.js';

@Controller('shipping')
export class ShippingController {
  constructor(private readonly shipping: ShippingService) {}

  /** Delivery prices for one listing to one of the buyer's addresses, across every courier, cheapest first. */
  @Post('quotes')
  getQuotes(@CurrentUserId() buyerId: string, @Body() body: QuoteRequestDto): Promise<ShippingOption[]> {
    return this.shipping.getQuotes(buyerId, body);
  }

  /** Seller books the courier on the order's quote. */
  @Post('orders/:orderId/send')
  sendOrder(@CurrentUserId() sellerId: string, @Param('orderId') orderId: string): Promise<SentShipment> {
    return this.shipping.sendOrder(sellerId, orderId);
  }

  @Get('orders/:orderId/shipment')
  getShipment(@CurrentUserId() actorId: string, @Param('orderId') orderId: string): Promise<ShipmentDetails> {
    return this.shipping.getShipmentDetails(actorId, orderId);
  }

  @Get('orders/:orderId/tracking')
  getTracking(@CurrentUserId() actorId: string, @Param('orderId') orderId: string): Promise<ShipmentTracking> {
    return this.shipping.getTracking(actorId, orderId);
  }
}
