import { Body, Controller, Delete, HttpCode, Param, Post } from '@nestjs/common';
import { IsIn, IsString, Length } from 'class-validator';

import { CurrentUserId } from '../common/current-user.decorator.js';
import { PrismaService } from '../prisma/prisma.service.js';

class PushDeviceDto {
  @IsString() @Length(20, 300) token!: string;
  @IsIn(['ios', 'android', 'web']) platform!: string;
}

/** The app registers its push token when a user signs in, and removes it on sign-out. */
@Controller('me/push-devices')
export class PushDevicesController {
  constructor(private readonly prisma: PrismaService) {}

  @Post()
  @HttpCode(204)
  async register(@CurrentUserId() userId: string, @Body() body: PushDeviceDto): Promise<void> {
    await this.prisma.pushDevice.upsert({
      where: { token: body.token },
      create: { userId, token: body.token, platform: body.platform },
      update: { userId, platform: body.platform, lastSeenAt: new Date() },
    });
  }

  @Delete(':token')
  @HttpCode(204)
  async remove(@CurrentUserId() userId: string, @Param('token') token: string): Promise<void> {
    await this.prisma.pushDevice.deleteMany({ where: { token, userId } });
  }
}
