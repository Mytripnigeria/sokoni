import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';

import { AdminArea, Can } from './admin.decorators.js';
import { CurrentAdmin } from './current-admin.decorator.js';
import type { AdminSession } from './admin.guard.js';
import { DeliveryRegionInput, LocationInput } from './admin.dto.js';
import {
  AdminArea as AreaView,
  AdminCity,
  AdminCountry,
  AdminDeliveryRegion,
  AdminLocationsService,
  AdminState,
} from './admin-locations.service.js';

/** Countries, states, cities, areas and the delivery regions that group them. */
@AdminArea()
@Controller('admin')
export class AdminLocationsController {
  constructor(private readonly locations: AdminLocationsService) {}

  @Can('catalogue.manage')
  @Get('countries')
  countries(): Promise<AdminCountry[]> {
    return this.locations.listCountries();
  }

  @Can('catalogue.manage')
  @Post('countries')
  createCountry(@CurrentAdmin() admin: AdminSession, @Body() body: LocationInput): Promise<AdminCountry> {
    return this.locations.createCountry(admin, body);
  }

  @Can('catalogue.manage')
  @Patch('countries/:id')
  updateCountry(@CurrentAdmin() admin: AdminSession, @Param('id') id: string, @Body() body: LocationInput): Promise<AdminCountry> {
    return this.locations.updateCountry(admin, id, body);
  }

  @Can('catalogue.manage')
  @Get('states')
  states(): Promise<AdminState[]> {
    return this.locations.listStates();
  }

  @Can('catalogue.manage')
  @Post('states')
  createState(@CurrentAdmin() admin: AdminSession, @Body() body: LocationInput): Promise<AdminState> {
    return this.locations.createState(admin, body);
  }

  @Can('catalogue.manage')
  @Patch('states/:id')
  updateState(@CurrentAdmin() admin: AdminSession, @Param('id') id: string, @Body() body: LocationInput): Promise<AdminState> {
    return this.locations.updateState(admin, id, body);
  }

  @Can('catalogue.manage')
  @Delete('states/:id')
  @HttpCode(204)
  async deleteState(@CurrentAdmin() admin: AdminSession, @Param('id') id: string): Promise<void> {
    await this.locations.deleteState(admin, id);
  }

  @Can('catalogue.manage')
  @Get('cities')
  cities(): Promise<AdminCity[]> {
    return this.locations.listCities();
  }

  @Can('catalogue.manage')
  @Post('cities')
  createCity(@CurrentAdmin() admin: AdminSession, @Body() body: LocationInput): Promise<AdminCity> {
    return this.locations.createCity(admin, body);
  }

  @Can('catalogue.manage')
  @Patch('cities/:id')
  updateCity(@CurrentAdmin() admin: AdminSession, @Param('id') id: string, @Body() body: LocationInput): Promise<AdminCity> {
    return this.locations.updateCity(admin, id, body);
  }

  @Can('catalogue.manage')
  @Delete('cities/:id')
  @HttpCode(204)
  async deleteCity(@CurrentAdmin() admin: AdminSession, @Param('id') id: string): Promise<void> {
    await this.locations.deleteCity(admin, id);
  }

  @Can('catalogue.manage')
  @Get('areas')
  areas(): Promise<AreaView[]> {
    return this.locations.listAreas();
  }

  @Can('catalogue.manage')
  @Post('areas')
  createArea(@CurrentAdmin() admin: AdminSession, @Body() body: LocationInput): Promise<AreaView> {
    return this.locations.createArea(admin, body);
  }

  @Can('catalogue.manage')
  @Patch('areas/:id')
  updateArea(@CurrentAdmin() admin: AdminSession, @Param('id') id: string, @Body() body: LocationInput): Promise<AreaView> {
    return this.locations.updateArea(admin, id, body);
  }

  @Can('catalogue.manage')
  @Delete('areas/:id')
  @HttpCode(204)
  async deleteArea(@CurrentAdmin() admin: AdminSession, @Param('id') id: string): Promise<void> {
    await this.locations.deleteArea(admin, id);
  }

  @Can('orders.manage')
  @Get('delivery-regions')
  regions(): Promise<AdminDeliveryRegion[]> {
    return this.locations.listDeliveryRegions();
  }

  @Can('catalogue.manage')
  @Post('delivery-regions')
  createRegion(@CurrentAdmin() admin: AdminSession, @Body() body: DeliveryRegionInput): Promise<AdminDeliveryRegion> {
    return this.locations.createDeliveryRegion(admin, body);
  }

  @Can('catalogue.manage')
  @Patch('delivery-regions/:id')
  updateRegion(@CurrentAdmin() admin: AdminSession, @Param('id') id: string, @Body() body: DeliveryRegionInput): Promise<AdminDeliveryRegion> {
    return this.locations.updateDeliveryRegion(admin, id, body);
  }

  @Can('catalogue.manage')
  @Delete('delivery-regions/:id')
  @HttpCode(204)
  async deleteRegion(@CurrentAdmin() admin: AdminSession, @Param('id') id: string): Promise<void> {
    await this.locations.deleteDeliveryRegion(admin, id);
  }
}
