import { Module } from '@nestjs/common';

import { APP_CONFIG } from '../config/config.module.js';
import type { AppConfig } from '../config/config.js';
import { NOTIFICATION_SENDER, NotificationsDispatcher } from './dispatcher.js';
import { PushDevicesController } from './push-devices.controller.js';
import { DevNotificationSender, HttpNotificationSender, type NotificationSender } from './senders.js';

@Module({
  controllers: [PushDevicesController],
  providers: [
    {
      provide: NOTIFICATION_SENDER,
      inject: [APP_CONFIG],
      useFactory: (config: AppConfig): NotificationSender =>
        config.devMocks ? new DevNotificationSender() : new HttpNotificationSender(config.notifications),
    },
    NotificationsDispatcher,
  ],
  exports: [NotificationsDispatcher, NOTIFICATION_SENDER],
})
export class NotificationsModule {}
