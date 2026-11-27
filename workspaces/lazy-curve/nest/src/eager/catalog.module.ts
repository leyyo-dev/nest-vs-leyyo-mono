import { Controller, Get, Module } from '@nestjs/common';
import { CatalogService } from '../areas/catalog.service.ts';

/** `GET /catalog`: the catalog area (graphql). */
@Controller('catalog')
class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  /** Asks the service of the area. */
  @Get()
  models(): Promise<string> {
    return this.catalog.models();
  }
}

/** The catalog area, imported by the application module. */
@Module({ controllers: [CatalogController], providers: [CatalogService] })
export class CatalogModule {}
