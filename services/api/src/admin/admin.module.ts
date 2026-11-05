import { Injectable, Module, type OnModuleInit } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';

import { APP_CONFIG } from '../config/config.module.js';
import type { AppConfig } from '../config/config.js';
import { LedgerModule } from '../ledger/ledger.module.js';
import { ListingsModule } from '../listings/listings.module.js';
import { OrdersModule } from '../orders/orders.module.js';
import { PaymentGatewayModule } from '../payments/payment-gateway.module.js';
import { PayoutsModule } from '../payouts/payouts.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { AdminGuard } from './admin.guard.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { seedSystemRoles } from './roles.seed.js';
import { AdminAuthController } from './admin-auth.controller.js';
import { AdminAuthService } from './admin-auth.service.js';
import { AdminCatalogueController } from './admin-catalogue.controller.js';
import { AdminCatalogueService } from './admin-catalogue.service.js';
import { AdminDashboardController } from './admin-dashboard.controller.js';
import { AdminDashboardService } from './admin-dashboard.service.js';
import { AdminEngagementController } from './admin-engagement.controller.js';
import { AdminExportsController } from './admin-exports.controller.js';
import { AdminExportsService } from './admin-exports.service.js';
import { AdminEngagementService } from './admin-engagement.service.js';
import { AdminListingsController } from './admin-listings.controller.js';
import { AdminListingsService } from './admin-listings.service.js';
import { AdminLocationsController } from './admin-locations.controller.js';
import { AdminLocationsService } from './admin-locations.service.js';
import { AdminMoneyController } from './admin-money.controller.js';
import { AdminMoneyService } from './admin-money.service.js';
import { AdminOrdersController } from './admin-orders.controller.js';
import { AdminOrdersService } from './admin-orders.service.js';
import { AdminPeopleController } from './admin-people.controller.js';
import { AdminPeopleService } from './admin-people.service.js';
import { AdminTrustController } from './admin-trust.controller.js';
import { AdminTrustService } from './admin-trust.service.js';

/** Makes sure the built-in roles exist when the API starts. */
@Injectable()
class AdminBootstrap implements OnModuleInit {
  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit(): Promise<void> {
    await seedSystemRoles(this.prisma);
  }
}

/** Everything the staff dashboard calls. Every route here is behind AdminGuard and a permission. */
@Module({
  imports: [
    JwtModule.registerAsync({
      inject: [APP_CONFIG],
      useFactory: (config: AppConfig) => ({ secret: config.jwtSecret, signOptions: { algorithm: 'HS256' } }),
    }),
    ListingsModule,
    LedgerModule,
    OrdersModule,
    PaymentGatewayModule,
    PayoutsModule,
    NotificationsModule,
  ],
  controllers: [
    AdminAuthController,
    AdminDashboardController,
    AdminCatalogueController,
    AdminLocationsController,
    AdminListingsController,
    AdminTrustController,
    AdminOrdersController,
    AdminMoneyController,
    AdminPeopleController,
    AdminEngagementController,
    AdminExportsController,
  ],
  providers: [
    AdminGuard,
    AdminAuthService,
    AdminDashboardService,
    AdminCatalogueService,
    AdminLocationsService,
    AdminListingsService,
    AdminTrustService,
    AdminOrdersService,
    AdminMoneyService,
    AdminPeopleService,
    AdminEngagementService,
    AdminExportsService,
    AdminBootstrap,
  ],
})
export class AdminModule {}
