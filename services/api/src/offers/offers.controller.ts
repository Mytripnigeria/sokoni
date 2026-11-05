import { Body, Controller, Get, Param, Post } from '@nestjs/common';

import { CurrentUserId } from '../common/current-user.decorator.js';
import { MakeOfferDto } from './offers.dto.js';
import { OffersService, type OfferView } from './offers.service.js';

@Controller()
export class OffersController {
  constructor(private readonly offers: OffersService) {}

  @Post('listings/:listingId/offers')
  makeOffer(
    @CurrentUserId() buyerId: string,
    @Param('listingId') listingId: string,
    @Body() body: MakeOfferDto,
  ): Promise<OfferView> {
    return this.offers.makeOffer(buyerId, listingId, body.amountKobo);
  }

  @Get('listings/:listingId/offers')
  forListing(@CurrentUserId() sellerId: string, @Param('listingId') listingId: string): Promise<OfferView[]> {
    return this.offers.listForSeller(sellerId, listingId);
  }

  @Get('me/offers')
  mine(@CurrentUserId() buyerId: string): Promise<OfferView[]> {
    return this.offers.listForBuyer(buyerId);
  }

  @Post('offers/:id/accept')
  accept(@CurrentUserId() sellerId: string, @Param('id') id: string): Promise<OfferView> {
    return this.offers.accept(sellerId, id);
  }

  @Post('offers/:id/decline')
  decline(@CurrentUserId() sellerId: string, @Param('id') id: string): Promise<OfferView> {
    return this.offers.decline(sellerId, id);
  }

  @Post('offers/:id/withdraw')
  withdraw(@CurrentUserId() buyerId: string, @Param('id') id: string): Promise<OfferView> {
    return this.offers.withdraw(buyerId, id);
  }
}
