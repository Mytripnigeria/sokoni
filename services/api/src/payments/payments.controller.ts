import { Controller, HttpCode, Param, Post } from '@nestjs/common';

import { CurrentUserId } from '../common/current-user.decorator.js';
import { PaymentsService, type CheckoutPayment } from './payments.service.js';

@Controller('orders')
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  /** Starts checkout payment for an order. The app opens `paymentLink`, or in mock mode completes it through /dev. */
  @Post(':id/payment')
  @HttpCode(200)
  startPayment(@CurrentUserId() buyerId: string, @Param('id') orderId: string): Promise<CheckoutPayment> {
    return this.payments.startCheckout(buyerId, orderId);
  }
}
