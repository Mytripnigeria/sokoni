import { Module } from '@nestjs/common';

import { LedgerModule } from '../ledger/ledger.module.js';
import { PaymentGatewayModule } from '../payments/payment-gateway.module.js';
import { PayoutsController } from './payouts.controller.js';
import { PayoutsService } from './payouts.service.js';

@Module({
  imports: [LedgerModule, PaymentGatewayModule],
  controllers: [PayoutsController],
  providers: [PayoutsService],
  exports: [PayoutsService],
})
export class PayoutsModule {}
