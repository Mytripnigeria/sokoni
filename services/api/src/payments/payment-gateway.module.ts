import { Module } from '@nestjs/common';

import { APP_CONFIG } from '../config/config.module.js';
import type { AppConfig } from '../config/config.js';
import { FlutterwaveClient } from './flutterwave.client.js';
import { MockPaymentGateway } from './mock-payment.gateway.js';
import { PaymentGateway } from './payment.gateway.js';

/** Provides the one PaymentGateway for the app: Flutterwave in production, the mock under DEV_MOCKS. */
@Module({
  providers: [
    {
      provide: PaymentGateway,
      inject: [APP_CONFIG],
      useFactory: (config: AppConfig): PaymentGateway => {
        if (config.mockPayments) return new MockPaymentGateway();
        if (!config.flutterwave.secretKey) throw new Error('FLW_SECRET_KEY is required (or set MOCK_PAYMENTS=true)');
        return new FlutterwaveClient({ secretKey: config.flutterwave.secretKey, baseUrl: config.flutterwave.baseUrl });
      },
    },
  ],
  exports: [PaymentGateway],
})
export class PaymentGatewayModule {}
