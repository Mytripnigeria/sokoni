import type { Page } from './paging.js';
import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';

import { AdminArea, Can } from './admin.decorators.js';
import { CurrentAdmin } from './current-admin.decorator.js';
import type { AdminSession } from './admin.guard.js';
import {
  AdminListQuery,
  FeaturedPackageInput,
  FeatureListingDto,
  GrantUserPackageDto,
  ListingPackageInput,
  PlaceFeaturedDto,
} from './admin.dto.js';
import {
  AdminFeaturedPackage,
  AdminListing,
  AdminListingDetail,
  AdminListingPackage,
  AdminListingsService,
  AdminPlacement,
  AdminUserPackage,
} from './admin-listings.service.js';

@AdminArea()
@Controller('admin')
export class AdminListingsController {
  constructor(private readonly listings: AdminListingsService) {}

  @Can('listings.moderate')
  @Get('listings')
  list(@Query() query: AdminListQuery): Promise<Page<AdminListing>> {
    return this.listings.listListings(query);
  }

  @Can('listings.moderate')
  @Get('listings/:id')
  get(@Param('id') id: string): Promise<AdminListingDetail> {
    return this.listings.getListing(id);
  }

  @Can('listings.moderate')
  @Post('listings/:id/feature')
  feature(@CurrentAdmin() admin: AdminSession, @Param('id') id: string, @Body() body: FeatureListingDto): Promise<AdminListingDetail> {
    return this.listings.setFeatured(admin, id, body.featured);
  }

  @Can('listings.moderate')
  @Post('listings/:id/hide')
  hide(@CurrentAdmin() admin: AdminSession, @Param('id') id: string): Promise<AdminListingDetail> {
    return this.listings.hide(admin, id);
  }

  @Can('listings.moderate')
  @Post('listings/:id/unhide')
  unhide(@CurrentAdmin() admin: AdminSession, @Param('id') id: string): Promise<AdminListingDetail> {
    return this.listings.unhide(admin, id);
  }

  @Can('listings.moderate')
  @Post('listings/:id/remove')
  remove(@CurrentAdmin() admin: AdminSession, @Param('id') id: string): Promise<AdminListingDetail> {
    return this.listings.remove(admin, id);
  }

  @Can('listings.moderate')
  @Post('listings/:id/restore')
  restore(@CurrentAdmin() admin: AdminSession, @Param('id') id: string): Promise<AdminListingDetail> {
    return this.listings.restore(admin, id);
  }

  @Can('packages.manage')
  @Get('listing-packages')
  listingPackages(): Promise<AdminListingPackage[]> {
    return this.listings.listListingPackages();
  }

  @Can('packages.manage')
  @Post('listing-packages')
  createListingPackage(@CurrentAdmin() admin: AdminSession, @Body() body: ListingPackageInput): Promise<AdminListingPackage> {
    return this.listings.createListingPackage(admin, body);
  }

  @Can('packages.manage')
  @Patch('listing-packages/:id')
  updateListingPackage(@CurrentAdmin() admin: AdminSession, @Param('id') id: string, @Body() body: ListingPackageInput): Promise<AdminListingPackage> {
    return this.listings.updateListingPackage(admin, id, body);
  }

  @Can('packages.manage')
  @Get('featured-packages')
  featuredPackages(): Promise<AdminFeaturedPackage[]> {
    return this.listings.listFeaturedPackages();
  }

  @Can('packages.manage')
  @Post('featured-packages')
  createFeaturedPackage(@CurrentAdmin() admin: AdminSession, @Body() body: FeaturedPackageInput): Promise<AdminFeaturedPackage> {
    return this.listings.createFeaturedPackage(admin, body);
  }

  @Can('packages.manage')
  @Patch('featured-packages/:id')
  updateFeaturedPackage(@CurrentAdmin() admin: AdminSession, @Param('id') id: string, @Body() body: FeaturedPackageInput): Promise<AdminFeaturedPackage> {
    return this.listings.updateFeaturedPackage(admin, id, body);
  }

  @Can('packages.manage')
  @Post('featured-packages/:id/placements')
  place(@CurrentAdmin() admin: AdminSession, @Param('id') id: string, @Body() body: PlaceFeaturedDto): Promise<AdminFeaturedPackage> {
    return this.listings.placeFeatured(admin, id, body);
  }

  @Can('packages.manage')
  @Get('featured-packages/:id/placements')
  placements(@Param('id') id: string): Promise<AdminPlacement[]> {
    return this.listings.listPlacements(id);
  }

  @Can('packages.manage')
  @Delete('featured-placements/:id')
  @HttpCode(204)
  async endPlacement(@CurrentAdmin() admin: AdminSession, @Param('id') id: string): Promise<void> {
    await this.listings.endPlacement(admin, id);
  }

  @Can('packages.manage')
  @Get('user-packages')
  userPackages(@Query() query: AdminListQuery): Promise<Page<AdminUserPackage>> {
    return this.listings.listUserPackages(query);
  }

  @Can('packages.manage')
  @Post('user-packages')
  grant(@CurrentAdmin() admin: AdminSession, @Body() body: GrantUserPackageDto): Promise<AdminUserPackage> {
    return this.listings.grantUserPackage(admin, body);
  }

  @Can('packages.manage')
  @Post('user-packages/:id/cancel')
  @HttpCode(204)
  async cancel(@CurrentAdmin() admin: AdminSession, @Param('id') id: string): Promise<void> {
    await this.listings.cancelUserPackage(admin, id);
  }
}
