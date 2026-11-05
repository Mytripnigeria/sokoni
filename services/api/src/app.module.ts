import { Module } from '@nestjs/common';

import { AdminModule } from './admin/admin.module.js';
import { AuthModule } from './auth/auth.module.js';
import { BoostsModule } from './boosts/boosts.module.js';
import { CatalogueModule } from './catalogue/catalogue.module.js';
import { ConfigModule } from './config/config.module.js';
import { CryptoModule } from './crypto/crypto.module.js';
import { DevModule } from './dev/dev.module.js';
import { LedgerModule } from './ledger/ledger.module.js';
import { ListingsModule } from './listings/listings.module.js';
import { MessagesModule } from './messages/messages.module.js';
import { OffersModule } from './offers/offers.module.js';
import { OrdersModule } from './orders/orders.module.js';
import { PaymentsModule } from './payments/payments.module.js';
import { PayoutsModule } from './payouts/payouts.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { ShippingModule } from './shipping/shipping.module.js';
import { UsersModule } from './users/users.module.js';
import { WebhooksModule } from './webhooks/webhooks.module.js';
import { TrustModule } from './trust/trust.module.js';
import { NotificationsModule } from './notifications/notifications.module.js';

@Module({
  imports: [
    ConfigModule,
    CryptoModule,
    PrismaModule,
    AuthModule,
    UsersModule,
    CatalogueModule,
    ListingsModule,
    BoostsModule,
    OffersModule,
    ShippingModule,
    LedgerModule,
    PaymentsModule,
    PayoutsModule,
    OrdersModule,
    MessagesModule,
    WebhooksModule,
    TrustModule,
    NotificationsModule,
    AdminModule,
    DevModule,
  ],
})
export class AppModule {}
