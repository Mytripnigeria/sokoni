import { Module } from '@nestjs/common';

import { BoostsModule } from '../boosts/boosts.module.js';
import { LedgerModule } from '../ledger/ledger.module.js';
import { PaymentGatewayModule } from './payment-gateway.module.js';
import { PaymentsController } from './payments.controller.js';
import { PaymentsService } from './payments.service.js';

@Module({
  imports: [LedgerModule, PaymentGatewayModule, BoostsModule],
  controllers: [PaymentsController],
  providers: [PaymentsService],
  exports: [PaymentsService],
})
export class PaymentsModule {}
