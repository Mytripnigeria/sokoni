import { Inject, Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import type { NotificationChannel as DbChannel } from '@prisma/client';

import { APP_CONFIG } from '../config/config.module.js';
import type { AppConfig } from '../config/config.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { audienceWhere } from './audience.js';
import { DeliveryError, NotificationSender, type Channel } from './senders.js';

export const NOTIFICATION_SENDER = Symbol('NOTIFICATION_SENDER');

const TICK_MS = 60 * 1000;
const PAGE_SIZE = 500;
const SEND_CONCURRENCY = 10;

interface Plan {
  userId: string;
  deviceToken: string | null;
  target: string | null;
  skipReason: string | null;
}

/**
 * Moves messages from QUEUED to sent. Each recipient gets one delivery row that records what happened, so a failed
 * send shows up with its reason and nothing is counted as delivered unless the provider accepted it.
 */
@Injectable()
export class NotificationsDispatcher implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(NotificationsDispatcher.name);
  private timer: NodeJS.Timeout | null = null;

  constructor(
    private readonly prisma: PrismaService,
    @Inject(NOTIFICATION_SENDER) private readonly sender: NotificationSender,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  onModuleInit(): void {
    if (!this.config.jobsEnabled) return;
    this.timer = setInterval(() => {
      this.tick().catch((error: unknown) => this.logger.error(`Notification tick failed: ${String(error)}`));
    }, TICK_MS);
    this.timer.unref();
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  /** Scheduled messages whose time has come are queued, then every queued message is sent. */
  async tick(now = new Date()): Promise<void> {
    await this.prisma.notification.updateMany({
      where: { status: 'SCHEDULED', scheduledAt: { lte: now } },
      data: { status: 'QUEUED', queuedAt: now },
    });
    const queued = await this.prisma.notification.findMany({ where: { status: 'QUEUED' }, select: { id: true }, take: 20 });
    for (const { id } of queued) await this.dispatch(id);
  }

  /** Sends one queued message to everyone in its audience. Safe to call twice: a message is claimed once. */
  async dispatch(id: string): Promise<{ delivered: number; failed: number; skipped: number } | null> {
    const claimed = await this.prisma.notification.updateMany({
      where: { id, status: 'QUEUED', dispatchedAt: null },
      data: { dispatchedAt: new Date() },
    });
    if (claimed.count === 0) return null;
    const message = await this.prisma.notification.findUniqueOrThrow({ where: { id } });

    const totals = { delivered: 0, failed: 0, skipped: 0 };
    let cursor: string | undefined;
    for (;;) {
      const users = await this.prisma.user.findMany({
        where: audienceWhere(message.audience),
        select: { id: true, phone: true, email: true, pushDevices: { select: { token: true } } },
        orderBy: { id: 'asc' },
        take: PAGE_SIZE,
        ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
      });
      if (users.length === 0) break;
      cursor = users[users.length - 1]!.id;

      const plans = users.flatMap((user) => planFor(message.channel, user));
      const skipped = plans.filter((plan) => plan.skipReason);
      if (skipped.length > 0) {
        await this.prisma.notificationDelivery.createMany({
          data: skipped.map((plan) => ({
            notificationId: id,
            userId: plan.userId,
            channel: message.channel as DbChannel,
            deviceToken: plan.deviceToken,
            status: 'SKIPPED' as const,
            error: plan.skipReason,
          })),
        });
        totals.skipped += skipped.length;
      }

      const sendable = plans.filter((plan) => !plan.skipReason);
      for (let index = 0; index < sendable.length; index += SEND_CONCURRENCY) {
        const batch = sendable.slice(index, index + SEND_CONCURRENCY);
        const outcomes = await Promise.all(batch.map((plan) => this.deliver(id, message, plan)));
        for (const outcome of outcomes) totals[outcome] += 1;
      }
    }

    const attempted = totals.delivered + totals.failed;
    const status = totals.failed === 0 ? 'SENT' : totals.delivered === 0 ? 'FAILED' : 'PARTIAL';
    await this.prisma.notification.update({
      where: { id },
      data: { status, recipientCount: attempted, deliveredCount: totals.delivered, failedCount: totals.failed },
    });
    return totals;
  }

  private async deliver(notificationId: string, message: { title: string; body: string; channel: DbChannel }, plan: Plan): Promise<'delivered' | 'failed'> {
    const row = await this.prisma.notificationDelivery.create({
      data: {
        notificationId,
        userId: plan.userId,
        channel: message.channel,
        deviceToken: plan.deviceToken,
        status: 'PENDING',
      },
    });
    try {
      await this.sender.send({ channel: message.channel as Channel, target: plan.target!, title: message.title, body: message.body });
      await this.prisma.notificationDelivery.update({ where: { id: row.id }, data: { status: 'SENT', attemptedAt: new Date() } });
      return 'delivered';
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      await this.prisma.notificationDelivery.update({ where: { id: row.id }, data: { status: 'FAILED', error: reason.slice(0, 300), attemptedAt: new Date() } });
      // A device that the provider no longer knows is removed, so it is not tried again.
      if (error instanceof DeliveryError && error.unregistered && plan.deviceToken) {
        await this.prisma.pushDevice.deleteMany({ where: { token: plan.deviceToken } });
      }
      return 'failed';
    }
  }
}

/** The addresses one user can be reached on, for one channel. A user without an address is skipped with the reason. */
function planFor(channel: DbChannel, user: { id: string; phone: string | null; email: string | null; pushDevices: { token: string }[] }): Plan[] {
  if (channel === 'PUSH') {
    if (user.pushDevices.length === 0) {
      return [{ userId: user.id, deviceToken: null, target: null, skipReason: 'No app installed on a registered device' }];
    }
    return user.pushDevices.map((device) => ({ userId: user.id, deviceToken: device.token, target: device.token, skipReason: null }));
  }
  if (channel === 'SMS') {
    return [{ userId: user.id, deviceToken: null, target: user.phone, skipReason: user.phone ? null : 'No phone number on the account' }];
  }
  return [{ userId: user.id, deviceToken: null, target: user.email, skipReason: user.email ? null : 'No email address on the account' }];
}
