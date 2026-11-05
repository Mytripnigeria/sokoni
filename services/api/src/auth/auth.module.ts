import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';

import { AuthGuard } from '../common/auth.guard.js';
import { APP_CONFIG } from '../config/config.module.js';
import type { AppConfig } from '../config/config.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { DevIdentityVerifier, GoogleIdentityVerifier, IdentityVerifier } from './identity-verifier.js';

@Module({
  imports: [
    PrismaModule,
    JwtModule.registerAsync({
      inject: [APP_CONFIG],
      useFactory: (config: AppConfig) => ({ secret: config.jwtSecret, signOptions: { algorithm: 'HS256' } }),
    }),
  ],
  controllers: [AuthController],
  providers: [
    {
      provide: IdentityVerifier,
      inject: [APP_CONFIG],
      useFactory: (config: AppConfig) =>
        config.devMocks
          ? new DevIdentityVerifier(
              config.googleClientIds.length > 0 ? new GoogleIdentityVerifier(config.googleClientIds) : undefined,
            )
          : new GoogleIdentityVerifier(config.googleClientIds),
    },
    AuthService,
    { provide: APP_GUARD, useClass: AuthGuard },
  ],
})
export class AuthModule {}
