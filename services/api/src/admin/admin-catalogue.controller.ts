import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';

import { AdminArea, Can } from './admin.decorators.js';
import { CurrentAdmin } from './current-admin.decorator.js';
import type { AdminSession } from './admin.guard.js';
import { BrandInput, CategoryInput, ConditionInput, CustomFieldInput, SizeInput } from './admin.dto.js';
import {
  AdminBrand,
  AdminCategory,
  AdminCondition,
  AdminCustomField,
  AdminCatalogueService,
  AdminSize,
} from './admin-catalogue.service.js';

@AdminArea()
@Controller('admin')
export class AdminCatalogueController {
  constructor(private readonly catalogue: AdminCatalogueService) {}

  @Can('catalogue.manage')
  @Get('categories')
  categories(): Promise<AdminCategory[]> {
    return this.catalogue.listCategories();
  }

  @Can('catalogue.manage')
  @Post('categories')
  createCategory(@CurrentAdmin() admin: AdminSession, @Body() body: CategoryInput): Promise<AdminCategory> {
    return this.catalogue.createCategory(admin, body);
  }

  @Can('catalogue.manage')
  @Patch('categories/:id')
  updateCategory(@CurrentAdmin() admin: AdminSession, @Param('id') id: string, @Body() body: CategoryInput): Promise<AdminCategory> {
    return this.catalogue.updateCategory(admin, id, body);
  }

  @Can('catalogue.manage')
  @Delete('categories/:id')
  @HttpCode(204)
  async deleteCategory(@CurrentAdmin() admin: AdminSession, @Param('id') id: string): Promise<void> {
    await this.catalogue.deleteCategory(admin, id);
  }

  @Can('catalogue.manage')
  @Get('brands')
  brands(): Promise<AdminBrand[]> {
    return this.catalogue.listBrands();
  }

  @Can('catalogue.manage')
  @Post('brands')
  createBrand(@CurrentAdmin() admin: AdminSession, @Body() body: BrandInput): Promise<AdminBrand> {
    return this.catalogue.createBrand(admin, body);
  }

  @Can('catalogue.manage')
  @Patch('brands/:id')
  updateBrand(@CurrentAdmin() admin: AdminSession, @Param('id') id: string, @Body() body: BrandInput): Promise<AdminBrand> {
    return this.catalogue.updateBrand(admin, id, body);
  }

  @Can('catalogue.manage')
  @Delete('brands/:id')
  @HttpCode(204)
  async deleteBrand(@CurrentAdmin() admin: AdminSession, @Param('id') id: string): Promise<void> {
    await this.catalogue.deleteBrand(admin, id);
  }

  @Can('catalogue.manage')
  @Get('sizes')
  sizes(): Promise<AdminSize[]> {
    return this.catalogue.listSizes();
  }

  @Can('catalogue.manage')
  @Post('sizes')
  createSize(@CurrentAdmin() admin: AdminSession, @Body() body: SizeInput): Promise<AdminSize> {
    return this.catalogue.createSize(admin, body);
  }

  @Can('catalogue.manage')
  @Patch('sizes/:id')
  updateSize(@CurrentAdmin() admin: AdminSession, @Param('id') id: string, @Body() body: SizeInput): Promise<AdminSize> {
    return this.catalogue.updateSize(admin, id, body);
  }

  @Can('catalogue.manage')
  @Delete('sizes/:id')
  @HttpCode(204)
  async deleteSize(@CurrentAdmin() admin: AdminSession, @Param('id') id: string): Promise<void> {
    await this.catalogue.deleteSize(admin, id);
  }

  @Can('catalogue.manage')
  @Get('conditions')
  conditions(): Promise<AdminCondition[]> {
    return this.catalogue.listConditions();
  }

  @Can('catalogue.manage')
  @Post('conditions')
  createCondition(@CurrentAdmin() admin: AdminSession, @Body() body: ConditionInput): Promise<AdminCondition> {
    return this.catalogue.createCondition(admin, body);
  }

  @Can('catalogue.manage')
  @Patch('conditions/:id')
  updateCondition(@CurrentAdmin() admin: AdminSession, @Param('id') id: string, @Body() body: ConditionInput): Promise<AdminCondition> {
    return this.catalogue.updateCondition(admin, id, body);
  }

  @Can('catalogue.manage')
  @Delete('conditions/:id')
  @HttpCode(204)
  async deleteCondition(@CurrentAdmin() admin: AdminSession, @Param('id') id: string): Promise<void> {
    await this.catalogue.deleteCondition(admin, id);
  }

  @Can('catalogue.manage')
  @Get('custom-fields')
  customFields(): Promise<AdminCustomField[]> {
    return this.catalogue.listCustomFields();
  }

  @Can('catalogue.manage')
  @Post('custom-fields')
  createCustomField(@CurrentAdmin() admin: AdminSession, @Body() body: CustomFieldInput): Promise<AdminCustomField> {
    return this.catalogue.createCustomField(admin, body);
  }

  @Can('catalogue.manage')
  @Patch('custom-fields/:id')
  updateCustomField(@CurrentAdmin() admin: AdminSession, @Param('id') id: string, @Body() body: CustomFieldInput): Promise<AdminCustomField> {
    return this.catalogue.updateCustomField(admin, id, body);
  }

  @Can('catalogue.manage')
  @Delete('custom-fields/:id')
  @HttpCode(204)
  async deleteCustomField(@CurrentAdmin() admin: AdminSession, @Param('id') id: string): Promise<void> {
    await this.catalogue.deleteCustomField(admin, id);
  }
}
