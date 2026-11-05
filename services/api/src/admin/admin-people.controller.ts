import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import type { UserStatus } from '@prisma/client';

import { AdminArea, Can } from './admin.decorators.js';
import { CurrentAdmin } from './current-admin.decorator.js';
import type { AdminSession } from './admin.guard.js';
import { AccountStatusDto, AdminListQuery, RoleInput, StaffInviteDto, StaffUpdateDto } from './admin.dto.js';
import { AdminCustomer, AdminPeopleService, AdminRoleView, AdminStaff, StaffInviteResult } from './admin-people.service.js';
import type { Page } from './paging.js';

@AdminArea()
@Controller('admin')
export class AdminPeopleController {
  constructor(private readonly people: AdminPeopleService) {}

  @Can('customers.manage')
  @Get('customers')
  customers(@Query() query: AdminListQuery): Promise<Page<AdminCustomer>> {
    return this.people.listCustomers(query);
  }

  @Can('customers.manage')
  @Patch('accounts/:id/status')
  @HttpCode(204)
  async setStatus(@CurrentAdmin() admin: AdminSession, @Param('id') id: string, @Body() body: AccountStatusDto): Promise<void> {
    await this.people.setAccountStatus(admin, id, body.status as UserStatus);
  }

  @Can('staff.manage')
  @Get('staff')
  staff(@Query() query: AdminListQuery): Promise<AdminStaff[]> {
    return this.people.listStaff(query);
  }

  @Can('staff.manage')
  @Post('staff')
  invite(@CurrentAdmin() admin: AdminSession, @Body() body: StaffInviteDto): Promise<StaffInviteResult> {
    return this.people.inviteStaff(admin, body);
  }

  @Can('staff.manage')
  @Post('staff/:id/invite')
  resend(@CurrentAdmin() admin: AdminSession, @Param('id') id: string): Promise<StaffInviteResult> {
    return this.people.resendInvite(admin, id);
  }

  @Can('staff.manage')
  @Patch('staff/:id')
  update(@CurrentAdmin() admin: AdminSession, @Param('id') id: string, @Body() body: StaffUpdateDto): Promise<AdminStaff> {
    return this.people.updateStaff(admin, id, body);
  }

  @Can('staff.manage')
  @Get('roles')
  roles(): Promise<{ permissions: { key: string; label: string }[]; roles: AdminRoleView[] }> {
    return this.people.listRoles();
  }

  @Can('staff.manage')
  @Post('roles')
  createRole(@CurrentAdmin() admin: AdminSession, @Body() body: RoleInput): Promise<AdminRoleView> {
    return this.people.createRole(admin, body);
  }

  @Can('staff.manage')
  @Patch('roles/:key')
  updateRole(@CurrentAdmin() admin: AdminSession, @Param('key') key: string, @Body() body: RoleInput): Promise<AdminRoleView> {
    return this.people.updateRole(admin, key, body);
  }

  @Can('staff.manage')
  @Delete('roles/:key')
  @HttpCode(204)
  async deleteRole(@CurrentAdmin() admin: AdminSession, @Param('key') key: string): Promise<void> {
    await this.people.deleteRole(admin, key);
  }
}
