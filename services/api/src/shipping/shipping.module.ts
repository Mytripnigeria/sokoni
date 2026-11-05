import { Module } from '@nestjs/common';

import { APP_CONFIG } from '../config/config.module.js';
import type { AppConfig } from '../config/config.js';
import { FakeShipbubble } from './fake-shipbubble.js';
import { ShipbubbleClient } from './shipbubble.client.js';
import { ShippingController } from './shipping.controller.js';
import { ShippingGateway } from './shipping.gateway.js';
import { ShippingService } from './shipping.service.js';

@Module({
  controllers: [ShippingController],
  providers: [
    {
      provide: ShippingGateway,
      inject: [APP_CONFIG],
      useFactory: (config: AppConfig): ShippingGateway =>
        config.mockShipping
          ? new FakeShipbubble()
          : new ShipbubbleClient({ apiKey: requireShipbubbleKey(config), baseUrl: config.shipbubble.baseUrl }),
    },
    ShippingService,
  ],
  exports: [ShippingGateway],
})
export class ShippingModule {}

/** Real shipping needs the Shipbubble key. Without it the API says so at start, instead of failing on the first quote. */
function requireShipbubbleKey(config: AppConfig): string {
  if (!config.shipbubble.apiKey) throw new Error('SHIPBUBBLE_API_KEY is required (or set MOCK_SHIPPING=true)');
  return config.shipbubble.apiKey;
}
