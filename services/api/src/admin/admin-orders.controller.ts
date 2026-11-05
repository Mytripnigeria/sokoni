import type { Page } from './paging.js';
import { Body, Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';

import { AdminArea, Can } from './admin.decorators.js';
import { CurrentAdmin } from './current-admin.decorator.js';
import type { AdminSession } from './admin.guard.js';
import { AdminListQuery, NoteDto, ResolveDisputeDto } from './admin.dto.js';
import { AdminDispute, AdminOrdersService, AdminOrderDetail, AdminTransaction } from './admin-orders.service.js';
import type { AdminOrder } from './views.js';

@AdminArea()
@Controller('admin')
export class AdminOrdersController {
  constructor(private readonly orders: AdminOrdersService) {}

  @Can('orders.manage')
  @Get('orders')
  list(@Query() query: AdminListQuery): Promise<Page<AdminOrder>> {
    return this.orders.listOrders(query);
  }

  @Can('orders.manage')
  @Get('orders/:id')
  get(@Param('id') id: string): Promise<AdminOrderDetail> {
    return this.orders.getOrder(id);
  }

  @Can('orders.manage')
  @Post('orders/:id/cancel')
  @HttpCode(204)
  async cancel(@CurrentAdmin() admin: AdminSession, @Param('id') id: string): Promise<void> {
    await this.orders.cancelUnpaid(admin, id);
  }

  @Can('orders.manage')
  @Post('orders/:id/refund')
  @HttpCode(204)
  async refund(@CurrentAdmin() admin: AdminSession, @Param('id') id: string, @Body() body: NoteDto): Promise<void> {
    await this.orders.refund(admin, id, body.note);
  }

  @Can('orders.manage')
  @Get('deliveries')
  deliveries(@Query() query: AdminListQuery): Promise<Page<AdminOrder>> {
    return this.orders.deliveries(query);
  }

  @Can('orders.manage')
  @Get('transactions')
  transactions(@Query() query: AdminListQuery): Promise<Page<AdminTransaction>> {
    return this.orders.transactions(query);
  }

  @Can('disputes.resolve')
  @Get('disputes')
  disputes(@Query() query: AdminListQuery): Promise<Page<AdminDispute>> {
    return this.orders.listDisputes(query);
  }

  @Can('disputes.resolve')
  @Post('disputes/:id/resolve')
  @HttpCode(204)
  async resolve(@CurrentAdmin() admin: AdminSession, @Param('id') id: string, @Body() body: ResolveDisputeDto): Promise<void> {
    await this.orders.resolveDispute(admin, id, body);
  }
}
