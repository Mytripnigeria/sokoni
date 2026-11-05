import { Module } from '@nestjs/common';

import { APP_CONFIG } from '../config/config.module.js';
import type { AppConfig } from '../config/config.js';
import { UsersModule } from '../users/users.module.js';
import { ImageStorage, LocalImageStorage } from './image-storage.js';
import { ListingsController } from './listings.controller.js';
import { ListingsService } from './listings.service.js';

@Module({
  imports: [UsersModule],
  controllers: [ListingsController],
  providers: [
    {
      provide: ImageStorage,
      inject: [APP_CONFIG],
      useFactory: (config: AppConfig) => new LocalImageStorage(config.uploadDir, config.publicBaseUrl),
    },
    ListingsService,
  ],
  exports: [ListingsService, ImageStorage],
})
export class ListingsModule {}
