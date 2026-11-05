import { Module } from '@nestjs/common';

import { PaymentsModule } from '../payments/payments.module.js';
import { ShippingModule } from '../shipping/shipping.module.js';
import { DevController } from './dev.controller.js';

@Module({
  imports: [PaymentsModule, ShippingModule],
  controllers: [DevController],
})
export class DevModule {}
