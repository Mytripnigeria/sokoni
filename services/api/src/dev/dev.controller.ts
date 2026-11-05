import { Body, Controller, HttpCode, Inject, NotFoundException, Param, Post } from '@nestjs/common';

import { Public } from '../common/public.decorator.js';
import { APP_CONFIG } from '../config/config.module.js';
import type { AppConfig } from '../config/config.js';
import { PaymentsService } from '../payments/payments.service.js';
import { FakeShipbubble } from '../shipping/fake-shipbubble.js';
import { ShippingGateway } from '../shipping/shipping.gateway.js';

/**
 * Developer-only routes that stand in for provider callbacks (a buyer paying on the Flutterwave page, a courier
 * moving a parcel). Every route returns 404 unless DEV_MOCKS=true.
 */
@Controller('dev')
export class DevController {
  constructor(
    private readonly payments: PaymentsService,
    private readonly shipping: ShippingGateway,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  @Public()
  @Post('payments/:txRef/complete')
  @HttpCode(200)
  completePayment(@Param('txRef') txRef: string) {
    this.guard(this.config.mockPayments);
    return this.payments.completeMockCharge(txRef);
  }

  @Public()
  @Post('shipments/:providerShipmentId/status')
  @HttpCode(200)
  setShipmentStatus(@Param('providerShipmentId') id: string, @Body() body: { status: string }) {
    this.guard(this.config.mockShipping);
    if (!(this.shipping instanceof FakeShipbubble)) throw new NotFoundException();
    if (!this.shipping.setStatus(id, body.status)) throw new NotFoundException('Unknown shipment');
    return { status: body.status };
  }

  /** Simulation routes only exist while their provider is mocked. */
  private guard(enabled: boolean): void {
    if (!enabled) throw new NotFoundException();
  }
}
