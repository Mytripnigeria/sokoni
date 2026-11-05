import { Logger, Module } from '@nestjs/common';

import { APP_CONFIG } from '../config/config.module.js';
import type { AppConfig } from '../config/config.js';
import { FlutterwaveClient } from './flutterwave.client.js';
import { MockPaymentGateway } from './mock-payment.gateway.js';
import { PaymentGateway } from './payment.gateway.js';
import { UnconfiguredPaymentGateway } from './unconfigured-payment.gateway.js';

/**
 * Picks the one PaymentGateway for the app. The mock under DEV_MOCKS, Flutterwave when FLW_SECRET_KEY is set,
 * and otherwise a gateway that refuses payments and says what to configure. The API still starts without a key.
 */
export function createPaymentGateway(config: AppConfig): PaymentGateway {
  if (config.mockPayments) return new MockPaymentGateway();
  if (!config.flutterwave.secretKey) {
    new Logger('PaymentGateway').warn('FLW_SECRET_KEY is not set: payments are disabled until it is added.');
    return new UnconfiguredPaymentGateway();
  }
  return new FlutterwaveClient({ secretKey: config.flutterwave.secretKey, baseUrl: config.flutterwave.baseUrl });
}

@Module({
  providers: [
    {
      provide: PaymentGateway,
      inject: [APP_CONFIG],
      useFactory: createPaymentGateway,
    },
  ],
  exports: [PaymentGateway],
})
export class PaymentGatewayModule {}
