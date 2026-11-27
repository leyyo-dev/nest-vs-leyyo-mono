import { Controller, Get } from '@nestjs/common';
import { LazyModuleLoader } from '@nestjs/core';

/** `GET /catalog`: the catalog area (graphql). */
@Controller('catalog')
export class CatalogController {
  constructor(private readonly lazyModuleLoader: LazyModuleLoader) {}

  /** Loads the catalog module on the first call (cached after it), then asks its service. */
  @Get()
  async models(): Promise<string> {
    const { CatalogModule } = await import('./catalog.module.js');
    const moduleRef = await this.lazyModuleLoader.load(() => CatalogModule);
    const { CatalogService } = await import('../areas/catalog.service.js');
    return moduleRef.get(CatalogService).models();
  }
}
