import type { Page } from './paging.js';
import { Body, Controller, Get, HttpCode, Param, Post, Put, Query } from '@nestjs/common';

import { AdminArea, Can } from './admin.decorators.js';
import { CurrentAdmin } from './current-admin.decorator.js';
import type { AdminSession } from './admin.guard.js';
import { AdminListQuery, FeeSettingsDto, RejectPayoutDto } from './admin.dto.js';
import { AdminMoneyService, type AdminPayout, type FeeChangeView, type FeeSettingsView } from './admin-money.service.js';

@AdminArea()
@Controller('admin')
export class AdminMoneyController {
  constructor(private readonly money: AdminMoneyService) {}

  @Can('payouts.approve')
  @Get('payouts')
  payouts(@Query() query: AdminListQuery): Promise<Page<AdminPayout>> {
    return this.money.listPayouts(query);
  }

  @Can('payouts.approve')
  @Post('payouts/:id/approve')
  @HttpCode(204)
  async approve(@CurrentAdmin() admin: AdminSession, @Param('id') id: string): Promise<void> {
    await this.money.approvePayout(admin, id);
  }

  @Can('payouts.approve')
  @Post('payouts/:id/reject')
  @HttpCode(204)
  async reject(@CurrentAdmin() admin: AdminSession, @Param('id') id: string, @Body() body: RejectPayoutDto): Promise<void> {
    await this.money.rejectPayout(admin, id, body);
  }

  @Can('settings.manage')
  @Get('settings')
  settings(): Promise<FeeSettingsView> {
    return this.money.getSettings();
  }

  @Can('settings.manage')
  @Put('settings')
  update(@CurrentAdmin() admin: AdminSession, @Body() body: FeeSettingsDto): Promise<FeeSettingsView> {
    return this.money.updateSettings(admin, body);
  }

  @Can('settings.manage')
  @Get('settings/history')
  history(): Promise<FeeChangeView[]> {
    return this.money.feeHistory();
  }
}
