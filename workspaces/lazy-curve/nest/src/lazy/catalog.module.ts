import { Module } from '@nestjs/common';
import { CatalogService } from '../areas/catalog.service.ts';

/** The catalog area, loaded by `LazyModuleLoader`; it has no controllers. */
@Module({ providers: [CatalogService] })
export class CatalogModule {}
