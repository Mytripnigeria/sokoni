import { Body, Controller, Get, HttpCode, HttpException, HttpStatus, Ip, Post } from '@nestjs/common';

import { RateLimiter } from '../common/rate-limit.js';
import { Public } from '../common/public.decorator.js';
import { AdminArea } from './admin.decorators.js';
import { AdminActivateDto, AdminLoginDto } from './admin.dto.js';
import { AdminAuthService, type AdminProfile, type AdminSignIn } from './admin-auth.service.js';
import { CurrentAdmin } from './current-admin.decorator.js';
import type { AdminSession } from './admin.guard.js';

@Controller('admin/auth')
export class AdminAuthController {
  /** Every sign-in attempt counts against the address that made it. Accounts also lock on their own (see the service). */
  private readonly attempts = new RateLimiter(100, 15 * 60 * 1000);

  constructor(private readonly auth: AdminAuthService) {}

  private guard(ip: string): void {
    if (!this.attempts.allow(ip)) {
      throw new HttpException('Too many sign-in attempts from this address. Wait 15 minutes and try again.', HttpStatus.TOO_MANY_REQUESTS);
    }
  }

  @Public()
  @Post('login')
  @HttpCode(200)
  login(@Ip() ip: string, @Body() body: AdminLoginDto): Promise<AdminSignIn> {
    this.guard(ip);
    return this.auth.login(body);
  }

  @Public()
  @Post('activate')
  @HttpCode(200)
  activate(@Ip() ip: string, @Body() body: AdminActivateDto): Promise<AdminSignIn> {
    this.guard(ip);
    return this.auth.activate(body);
  }

  @AdminArea()
  @Get('me')
  me(@CurrentAdmin() admin: AdminSession): Promise<AdminProfile> {
    return this.auth.profile(admin.id);
  }
}
