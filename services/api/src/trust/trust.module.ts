import { Module } from '@nestjs/common';

import { TrustController } from './trust.controller.js';
import { TrustService } from './trust.service.js';

/** Customer-facing trust and safety routes. The staff side lives in admin/. */
@Module({
  controllers: [TrustController],
  providers: [TrustService],
})
export class TrustModule {}
