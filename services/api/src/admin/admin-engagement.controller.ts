import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import type { Page } from './paging.js';

import { AdminArea, Can } from './admin.decorators.js';
import { CurrentAdmin } from './current-admin.decorator.js';
import type { AdminSession } from './admin.guard.js';
import { AdminListQuery, NotificationDto } from './admin.dto.js';
import { AdminAuditEntry, AdminEngagementService, AdminNotification } from './admin-engagement.service.js';

@AdminArea()
@Controller('admin')
export class AdminEngagementController {
  constructor(private readonly engagement: AdminEngagementService) {}

  @Can('notifications.send')
  @Get('notifications')
  list(@Query() query: AdminListQuery): Promise<Page<AdminNotification>> {
    return this.engagement.listNotifications(query);
  }

  @Can('notifications.send')
  @Post('notifications')
  send(@CurrentAdmin() admin: AdminSession, @Body() body: NotificationDto): Promise<AdminNotification> {
    return this.engagement.createNotification(admin, body);
  }

  @Can('audit.view')
  @Get('audit')
  audit(@Query() query: AdminListQuery): Promise<Page<AdminAuditEntry>> {
    return this.engagement.listAudit(query);
  }
}
