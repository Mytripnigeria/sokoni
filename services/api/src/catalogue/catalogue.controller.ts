import { Controller, Get } from '@nestjs/common';

import { Public } from '../common/public.decorator.js';
import { CatalogueService, type CatalogueView } from './catalogue.service.js';

@Controller('catalogue')
export class CatalogueController {
  constructor(private readonly catalogue: CatalogueService) {}

  @Public()
  @Get()
  get(): Promise<CatalogueView> {
    return this.catalogue.getCatalogue();
  }
}
