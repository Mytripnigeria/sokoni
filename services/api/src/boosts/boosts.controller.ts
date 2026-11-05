import { Body, Controller, Get, Param, Post } from '@nestjs/common';

import { CurrentUserId } from '../common/current-user.decorator.js';
import { Public } from '../common/public.decorator.js';
import { BOOST_PLANS, type BoostPlan } from './boost-plans.js';
import { StartBoostDto } from './boosts.dto.js';
import { BoostsService, type BoostCheckout, type BoostView } from './boosts.service.js';

@Controller()
export class BoostsController {
  constructor(private readonly boosts: BoostsService) {}

  /** The boost plans and their prices. Public, so the app can show them before sign-in. */
  @Public()
  @Get('boost-plans')
  plans(): readonly BoostPlan[] {
    return BOOST_PLANS;
  }

  /** Starts a boost payment for a live advert. The app opens `paymentLink`, or in mock mode completes it through /dev. */
  @Post('listings/:id/boosts')
  start(
    @CurrentUserId() sellerId: string,
    @Param('id') listingId: string,
    @Body() body: StartBoostDto,
  ): Promise<BoostCheckout> {
    return this.boosts.start(sellerId, listingId, body.plan);
  }

  @Get('boosts/:id')
  status(@CurrentUserId() sellerId: string, @Param('id') boostId: string): Promise<BoostView> {
    return this.boosts.status(sellerId, boostId);
  }
}
