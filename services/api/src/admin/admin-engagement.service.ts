import { pageArgs, pageOf, type Page } from './paging.js';
import { Injectable, Logger } from '@nestjs/common';
import type { NotificationAudience } from '@prisma/client';

import { PrismaService } from '../prisma/prisma.service.js';
import { humanize } from '../common/text.js';
import { recordAudit } from './audit.js';
import { NotificationsDispatcher } from '../notifications/dispatcher.js';
import { audienceWhere } from '../notifications/audience.js';
import type { AdminListQuery, NotificationDto } from './admin.dto.js';

export interface AdminNotification {
  id: string;
  title: string;
  audience: string;
  channel: string;
  status: string;
  recipients: number;
  delivered: number;
  failed: number;
  sentAt: string;
}

export interface AdminAuditEntry {
  id: string;
  actor: string;
  action: string;
  target: string;
  createdAt: string;
}

const AUDIENCE_LABEL: Record<NotificationAudience, string> = {
  ALL_BUYERS: 'All buyers',
  ALL_SELLERS: 'All sellers',
  LAGOS_CUSTOMERS: 'Customers in Lagos',
  UNVERIFIED_SELLERS: 'Unverified sellers',
  PAYOUT_RECIPIENTS: 'Payout recipients',
};

/** The sentence the audit log shows for each action code. Unknown codes fall back to a humanized code. */
const ACTION_LABEL: Record<string, string> = {
  'listing.hide': 'Hid advertisement',
  'listing.unhide': 'Showed advertisement',
  'listing.remove': 'Removed advertisement',
  'listing.restore': 'Restored advertisement',
  'listing.feature': 'Featured advertisement',
  'listing.unfeature': 'Removed featured status',
  'category.create': 'Created category',
  'category.update': 'Changed category',
  'category.delete': 'Deleted category',
  'brand.create': 'Created brand',
  'brand.update': 'Changed brand',
  'brand.delete': 'Deleted brand',
  'seller.verify': 'Verified seller',
  'seller.unverify': 'Removed seller verification',
  'verification.approve': 'Approved seller verification',
  'verification.reject': 'Rejected seller verification',
  'review.hide': 'Hid review',
  'review.show': 'Showed review',
  'report.action': 'Acted on report',
  'report.dismiss': 'Dismissed report',
  'order.cancel': 'Cancelled order',
  'order.refund': 'Refunded order',
  'dispute.resolve': 'Resolved dispute',
  'payout.approve': 'Approved payout',
  'payout.reject': 'Rejected payout',
  'settings.update': 'Changed fees and delivery settings',
  'account.status': 'Changed account status',
  'staff.invite': 'Invited staff member',
  'staff.update': 'Changed staff access',
  'notification.send': 'Sent notification',
  'featured.place': 'Placed advertisement in a featured slot',
  'featured.end': 'Ended a featured placement',
  'user_package.grant': 'Granted listing package',
  'user_package.cancel': 'Cancelled listing package',
};

type Actor = { id: string };

@Injectable()
export class AdminEngagementService {
  private readonly logger = new Logger(AdminEngagementService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly dispatcher: NotificationsDispatcher,
  ) {}

  async listNotifications(query: AdminListQuery): Promise<Page<AdminNotification>> {
    const args = pageArgs(query);
    const [rows, total] = await Promise.all([
      this.prisma.notification.findMany({ orderBy: { createdAt: 'desc' }, skip: args.skip, take: args.take }),
      this.prisma.notification.count(),
    ]);
    const items = rows.map((row) => ({
      id: row.id,
      title: row.title,
      audience: AUDIENCE_LABEL[row.audience],
      channel: row.channel,
      status: row.status,
      recipients: row.recipientCount,
      delivered: row.deliveredCount,
      failed: row.failedCount,
      sentAt: (row.dispatchedAt ?? row.queuedAt ?? row.scheduledAt ?? row.createdAt).toISOString(),
    }));
    return pageOf(items, total, args);
  }

  /**
   * Records a message to a group. Status says what happens next: a draft is kept, a scheduled one waits for its time,
   * and anything else is queued. Delivery happens once a push, SMS or email provider is connected.
   */
  async createNotification(actor: Actor, input: NotificationDto): Promise<AdminNotification> {
    const recipientCount = await this.audienceCount(input.audience);
    const scheduledAt = input.scheduledAt ? new Date(input.scheduledAt) : null;
    const status = input.draft ? 'DRAFT' : scheduledAt && scheduledAt > new Date() ? 'SCHEDULED' : 'QUEUED';
    const row = await this.prisma.$transaction(async (tx) => {
      const created = await tx.notification.create({
        data: {
          title: input.title,
          body: input.body,
          audience: input.audience,
          channel: input.channel,
          status,
          recipientCount,
          scheduledAt,
          queuedAt: status === 'QUEUED' ? new Date() : null,
          createdById: actor.id,
        },
      });
      await recordAudit(tx, { actorId: actor.id, action: 'notification.send', entityType: 'Notification', entityId: created.id, label: created.title, details: { audience: input.audience, status } });
      return created;
    });
    // Queued messages go out in the background. The history shows the result once they have been sent.
    if (row.status === 'QUEUED') {
      this.dispatcher.dispatch(row.id).catch((error: unknown) => this.logger.error(`Notification ${row.id} failed: ${String(error)}`));
    }
    return {
      id: row.id,
      title: row.title,
      audience: AUDIENCE_LABEL[row.audience],
      channel: row.channel,
      status: row.status,
      recipients: row.recipientCount,
      delivered: row.deliveredCount,
      failed: row.failedCount,
      sentAt: (row.queuedAt ?? row.scheduledAt ?? row.createdAt).toISOString(),
    };
  }

  async listAudit(query: AdminListQuery): Promise<Page<AdminAuditEntry>> {
    const search = query.q?.trim();
    const where = search ? { OR: [{ action: { contains: search } }, { entityId: { contains: search } }, { entityType: { contains: search } }] } : {};
    const args = pageArgs(query);
    const [rows, total] = await Promise.all([
      this.prisma.auditLog.findMany({ where, orderBy: { createdAt: 'desc' }, skip: args.skip, take: args.take }),
      this.prisma.auditLog.count({ where }),
    ]);
    const actorIds = [...new Set(rows.map((row) => row.actorId))];
    const admins = new Map(
      (await this.prisma.adminUser.findMany({ where: { id: { in: actorIds } }, select: { id: true, name: true } })).map((admin) => [admin.id, admin.name]),
    );
    const items = rows.map((row) => {
      const after = (row.after ?? {}) as { label?: string };
      return {
        id: row.id,
        actor: admins.get(row.actorId) ?? 'System',
        action: ACTION_LABEL[row.action] ?? humanize(row.action.replace('.', ' ')),
        target: after.label ?? row.entityId,
        createdAt: row.createdAt.toISOString(),
      };
    });
    return pageOf(items, total, args);
  }

  /** How many people a group reaches right now. Counted when the message is recorded. */
  private audienceCount(audience: NotificationDto['audience']): Promise<number> {
    return this.prisma.user.count({ where: audienceWhere(audience) });
  }
}
