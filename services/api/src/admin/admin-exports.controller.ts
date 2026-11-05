import { Controller, Get, Header, Param, Query } from '@nestjs/common';

import { AdminArea, Can } from './admin.decorators.js';
import { CurrentAdmin } from './current-admin.decorator.js';
import type { AdminSession } from './admin.guard.js';
import { AdminListQuery } from './admin.dto.js';
import { AdminExportsService, type ExportResource } from './admin-exports.service.js';

/** CSV downloads. Each one uses the filters on its screen and needs that screen's permission. */
@AdminArea()
@Controller('admin/exports')
export class AdminExportsController {
  constructor(private readonly exports: AdminExportsService) {}

  @Can('orders.manage')
  @Get('orders')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  orders(@CurrentAdmin() admin: AdminSession, @Query() query: AdminListQuery) {
    return this.run(admin, 'orders', query);
  }

  @Can('orders.manage')
  @Get('transactions')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  transactions(@CurrentAdmin() admin: AdminSession, @Query() query: AdminListQuery) {
    return this.run(admin, 'transactions', query);
  }

  @Can('payouts.approve')
  @Get('payouts')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  payouts(@CurrentAdmin() admin: AdminSession, @Query() query: AdminListQuery) {
    return this.run(admin, 'payouts', query);
  }

  @Can('customers.manage')
  @Get('customers')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  customers(@CurrentAdmin() admin: AdminSession, @Query() query: AdminListQuery) {
    return this.run(admin, 'customers', query);
  }

  @Can('sellers.verify')
  @Get('sellers')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  sellers(@CurrentAdmin() admin: AdminSession, @Query() query: AdminListQuery) {
    return this.run(admin, 'sellers', query);
  }

  @Can('listings.moderate')
  @Get('listings')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  listings(@CurrentAdmin() admin: AdminSession, @Query() query: AdminListQuery) {
    return this.run(admin, 'listings', query);
  }

  @Can('audit.view')
  @Get('audit')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  audit(@CurrentAdmin() admin: AdminSession, @Query() query: AdminListQuery) {
    return this.run(admin, 'audit', query);
  }

  @Can('dashboard.view')
  @Get('sales')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  sales(@CurrentAdmin() admin: AdminSession, @Query() query: AdminListQuery) {
    return this.run(admin, 'sales', query);
  }

  private async run(admin: AdminSession, resource: ExportResource, query: AdminListQuery): Promise<string> {
    return (await this.exports.export(admin, resource, query)).csv;
  }
}
