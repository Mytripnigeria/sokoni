import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Put } from '@nestjs/common';

import { CurrentUserId } from '../common/current-user.decorator.js';
import { AddressDto, SellerProfileDto, UpdateAddressDto, UpdateMeDto } from './users.dto.js';
import { UsersService, type AddressView, type MeView } from './users.service.js';

@Controller('me')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  me(@CurrentUserId() userId: string): Promise<MeView> {
    return this.users.getMe(userId);
  }

  @Patch()
  updateMe(@CurrentUserId() userId: string, @Body() body: UpdateMeDto): Promise<MeView> {
    return this.users.updateMe(userId, body);
  }

  @Get('addresses')
  addresses(@CurrentUserId() userId: string): Promise<AddressView[]> {
    return this.users.listAddresses(userId);
  }

  @Post('addresses')
  addAddress(@CurrentUserId() userId: string, @Body() body: AddressDto): Promise<AddressView> {
    return this.users.addAddress(userId, body);
  }

  @Patch('addresses/:id')
  updateAddress(
    @CurrentUserId() userId: string,
    @Param('id') id: string,
    @Body() body: UpdateAddressDto,
  ): Promise<AddressView> {
    return this.users.updateAddress(userId, id, body);
  }

  @Delete('addresses/:id')
  @HttpCode(204)
  async deleteAddress(@CurrentUserId() userId: string, @Param('id') id: string): Promise<void> {
    await this.users.deleteAddress(userId, id);
  }

  @Get('seller-profile')
  sellerProfile(@CurrentUserId() userId: string) {
    return this.users.getSellerProfile(userId);
  }

  @Put('seller-profile')
  upsertSellerProfile(@CurrentUserId() userId: string, @Body() body: SellerProfileDto) {
    return this.users.upsertSellerProfile(userId, body);
  }
}
