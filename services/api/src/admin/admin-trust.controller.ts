import type { Page } from './paging.js';
import { Body, Controller, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';

import { AdminArea, Can } from './admin.decorators.js';
import { CurrentAdmin } from './current-admin.decorator.js';
import type { AdminSession } from './admin.guard.js';
import { AdminListQuery, HideReviewDto, RejectVerificationDto, ReportActionDto, NoteDto, VerifiedDto } from './admin.dto.js';
import { AdminReport, AdminReview, AdminSeller, AdminTrustService, AdminVerification } from './admin-trust.service.js';

@AdminArea()
@Controller('admin')
export class AdminTrustController {
  constructor(private readonly trust: AdminTrustService) {}

  @Can('sellers.verify')
  @Get('sellers')
  sellers(@Query() query: AdminListQuery): Promise<Page<AdminSeller>> {
    return this.trust.listSellers(query);
  }

  @Can('sellers.verify')
  @Patch('sellers/:id/verified')
  setVerified(@CurrentAdmin() admin: AdminSession, @Param('id') id: string, @Body() body: VerifiedDto): Promise<void> {
    return this.trust.setVerified(admin, id, body.verified);
  }

  @Can('sellers.verify')
  @Get('verifications')
  verifications(@Query() query: AdminListQuery): Promise<Page<AdminVerification>> {
    return this.trust.listVerifications(query);
  }

  @Can('sellers.verify')
  @Post('verifications/:id/approve')
  @HttpCode(204)
  async approve(@CurrentAdmin() admin: AdminSession, @Param('id') id: string): Promise<void> {
    await this.trust.approveVerification(admin, id);
  }

  @Can('sellers.verify')
  @Post('verifications/:id/reject')
  @HttpCode(204)
  async reject(@CurrentAdmin() admin: AdminSession, @Param('id') id: string, @Body() body: RejectVerificationDto): Promise<void> {
    await this.trust.rejectVerification(admin, id, body);
  }

  @Can('reports.resolve')
  @Get('reviews')
  reviews(@Query() query: AdminListQuery): Promise<Page<AdminReview>> {
    return this.trust.listReviews(query);
  }

  @Can('reports.resolve')
  @Patch('reviews/:id')
  @HttpCode(204)
  async setHidden(@CurrentAdmin() admin: AdminSession, @Param('id') id: string, @Body() body: HideReviewDto): Promise<void> {
    await this.trust.setReviewHidden(admin, id, body.hidden);
  }

  @Can('reports.resolve')
  @Get('reports')
  reports(@Query() query: AdminListQuery): Promise<Page<AdminReport>> {
    return this.trust.listReports(query);
  }

  @Can('reports.resolve')
  @Post('reports/:id/action')
  @HttpCode(204)
  async act(@CurrentAdmin() admin: AdminSession, @Param('id') id: string, @Body() body: ReportActionDto): Promise<void> {
    await this.trust.actOnReport(admin, id, body);
  }

  @Can('reports.resolve')
  @Post('reports/:id/dismiss')
  @HttpCode(204)
  async dismiss(@CurrentAdmin() admin: AdminSession, @Param('id') id: string, @Body() body: NoteDto): Promise<void> {
    await this.trust.dismissReport(admin, id, body.note);
  }
}
