import { Module } from '@nestjs/common';

import { ListingsModule } from '../listings/listings.module.js';
import { MessagesController } from './messages.controller.js';
import { MessagesService } from './messages.service.js';

@Module({
  imports: [ListingsModule],
  controllers: [MessagesController],
  providers: [MessagesService],
})
export class MessagesModule {}
