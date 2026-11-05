import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseArrayPipe,
  Patch,
  Post,
  Put,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { ListingStatus } from '@prisma/client';

import { CurrentUserId } from '../common/current-user.decorator.js';
import { OptionalUserId } from '../common/optional-user.decorator.js';
import { Public } from '../common/public.decorator.js';
import { CreateListingDto, SearchListingsDto, UpdateListingDto } from './listings.dto.js';
import { ListingsService, type SearchResult } from './listings.service.js';
import type { ListingView } from './listing.view.js';

const LISTING_STATUSES: ListingStatus[] = ['DRAFT', 'ACTIVE', 'RESERVED', 'SOLD', 'HIDDEN', 'REMOVED'];

@Controller()
export class ListingsController {
  constructor(private readonly listings: ListingsService) {}

  @Public()
  @Get('listings')
  search(@OptionalUserId() viewerId: string | undefined, @Query() query: SearchListingsDto): Promise<SearchResult> {
    return this.listings.search(viewerId, query);
  }

  @Public()
  @Get('listings/:id')
  get(@OptionalUserId() viewerId: string | undefined, @Param('id') id: string): Promise<ListingView> {
    return this.listings.getVisible(viewerId, id);
  }

  @Post('listings')
  create(@CurrentUserId() sellerId: string, @Body() body: CreateListingDto): Promise<ListingView> {
    return this.listings.create(sellerId, body);
  }

  @Patch('listings/:id')
  update(
    @CurrentUserId() sellerId: string,
    @Param('id') id: string,
    @Body() body: UpdateListingDto,
  ): Promise<ListingView> {
    return this.listings.update(sellerId, id, body);
  }

  @Post('listings/:id/publish')
  publish(@CurrentUserId() sellerId: string, @Param('id') id: string): Promise<ListingView> {
    return this.listings.publish(sellerId, id);
  }

  @Post('listings/:id/hide')
  hide(@CurrentUserId() sellerId: string, @Param('id') id: string): Promise<ListingView> {
    return this.listings.hide(sellerId, id);
  }

  @Delete('listings/:id')
  @HttpCode(204)
  async remove(@CurrentUserId() sellerId: string, @Param('id') id: string): Promise<void> {
    await this.listings.remove(sellerId, id);
  }

  /** Multipart upload. The photo is the `file` field. */
  @Post('listings/:id/images')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 8 * 1024 * 1024, files: 1 } }))
  async addPhoto(
    @CurrentUserId() sellerId: string,
    @Param('id') id: string,
    @UploadedFile() file: Express.Multer.File | undefined,
  ): Promise<ListingView> {
    if (!file) throw new BadRequestException('Attach the photo as the "file" field');
    return this.listings.addPhoto(sellerId, id, file.buffer);
  }

  @Delete('listings/:id/images/:imageId')
  removePhoto(
    @CurrentUserId() sellerId: string,
    @Param('id') id: string,
    @Param('imageId') imageId: string,
  ): Promise<ListingView> {
    return this.listings.removePhoto(sellerId, id, imageId);
  }

  @Put('listings/:id/favourite')
  @HttpCode(204)
  async favourite(@CurrentUserId() userId: string, @Param('id') id: string): Promise<void> {
    await this.listings.favourite(userId, id);
  }

  @Delete('listings/:id/favourite')
  @HttpCode(204)
  async unfavourite(@CurrentUserId() userId: string, @Param('id') id: string): Promise<void> {
    await this.listings.unfavourite(userId, id);
  }

  @Get('me/favourites')
  favourites(@CurrentUserId() userId: string): Promise<ListingView[]> {
    return this.listings.listFavourites(userId);
  }

  /** `?status=ACTIVE,HIDDEN` for the adverts tabs. Defaults to every status the seller can see. */
  @Get('me/listings')
  mine(
    @CurrentUserId() sellerId: string,
    @Query('status', new ParseArrayPipe({ items: String, separator: ',', optional: true })) status?: string[],
  ): Promise<ListingView[]> {
    const statuses = (status ?? LISTING_STATUSES).filter((s): s is ListingStatus =>
      (LISTING_STATUSES as string[]).includes(s),
    );
    return this.listings.listMine(sellerId, statuses);
  }
}
