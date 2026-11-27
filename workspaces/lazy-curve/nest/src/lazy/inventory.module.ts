import { Module } from '@nestjs/common';
import { InventoryService } from '../areas/inventory.service.ts';

/** The inventory area, loaded by `LazyModuleLoader`; it has no controllers. */
@Module({ providers: [InventoryService] })
export class InventoryModule {}
