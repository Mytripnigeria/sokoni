import { Module } from '@nestjs/common';

import { LedgerModule } from '../ledger/ledger.module.js';
import { PaymentGatewayModule } from '../payments/payment-gateway.module.js';
import { BoostsController } from './boosts.controller.js';
import { BoostsService } from './boosts.service.js';

@Module({
  imports: [LedgerModule, PaymentGatewayModule],
  controllers: [BoostsController],
  providers: [BoostsService],
  exports: [BoostsService],
})
export class BoostsModule {}
