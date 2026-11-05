import { Body, Controller, Delete, Get, HttpCode, Param, Post } from '@nestjs/common';

import { CurrentUserId } from '../common/current-user.decorator.js';
import { Public } from '../common/public.decorator.js';
import type { Bank } from '../payments/payment.gateway.js';
import { AddBankAccountDto, RequestPayoutDto } from './payouts.dto.js';
import { PayoutsService, type BankAccountView, type PayoutView, type WalletView } from './payouts.service.js';

@Controller()
export class PayoutsController {
  constructor(private readonly payouts: PayoutsService) {}

  /** Bank list for the add-account screen. Public, since it holds nothing private. */
  @Public()
  @Get('banks')
  banks(): Promise<Bank[]> {
    return this.payouts.listBanks();
  }

  @Get('me/bank-accounts')
  bankAccounts(@CurrentUserId() userId: string): Promise<BankAccountView[]> {
    return this.payouts.listBankAccounts(userId);
  }

  @Post('me/bank-accounts')
  addBankAccount(@CurrentUserId() userId: string, @Body() body: AddBankAccountDto): Promise<BankAccountView> {
    return this.payouts.addBankAccount(userId, body);
  }

  @Delete('me/bank-accounts/:id')
  @HttpCode(204)
  async removeBankAccount(@CurrentUserId() userId: string, @Param('id') id: string): Promise<void> {
    await this.payouts.removeBankAccount(userId, id);
  }

  @Get('me/wallet')
  wallet(@CurrentUserId() userId: string): Promise<WalletView> {
    return this.payouts.wallet(userId);
  }

  @Get('me/payouts')
  listPayouts(@CurrentUserId() userId: string): Promise<PayoutView[]> {
    return this.payouts.listPayouts(userId);
  }

  @Post('me/payouts')
  requestPayout(@CurrentUserId() userId: string, @Body() body: RequestPayoutDto): Promise<PayoutView> {
    return this.payouts.requestPayout(userId, body);
  }
}
