import { Body, Controller, Get, Param, Post } from '@nestjs/common';

import { CurrentUserId } from '../common/current-user.decorator.js';
import { OpenDisputeDto, ReportDto, SellerVerificationDto } from '../admin/admin.dto.js';
import { SellerVerificationView, TrustService } from './trust.service.js';

@Controller()
export class TrustController {
  constructor(private readonly trust: TrustService) {}

  /** Report an advertisement or a seller. Staff review every report. */
  @Post('reports')
  report(@CurrentUserId() reporterId: string, @Body() body: ReportDto): Promise<{ id: string }> {
    return this.trust.report(reporterId, body);
  }

  @Get('me/seller-verification')
  verificationStatus(@CurrentUserId() userId: string): Promise<SellerVerificationView | null> {
    return this.trust.verificationStatus(userId);
  }

  @Post('me/seller-verification')
  submitVerification(@CurrentUserId() userId: string, @Body() body: SellerVerificationDto): Promise<SellerVerificationView> {
    return this.trust.submitVerification(userId, body);
  }

  @Post('orders/:id/dispute')
  openDispute(@CurrentUserId() buyerId: string, @Param('id') orderId: string, @Body() body: OpenDisputeDto): Promise<{ id: string }> {
    return this.trust.openDispute(buyerId, orderId, body);
  }
}
