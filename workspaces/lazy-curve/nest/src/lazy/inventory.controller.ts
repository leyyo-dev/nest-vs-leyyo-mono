import { Controller, Get } from '@nestjs/common';
import { LazyModuleLoader } from '@nestjs/core';

/** `GET /inventory`: the inventory area (dataloader). */
@Controller('inventory')
export class InventoryController {
  constructor(private readonly lazyModuleLoader: LazyModuleLoader) {}

  /** Loads the inventory module on the first call (cached after it), then asks its service. */
  @Get()
  async stock(): Promise<string> {
    const { InventoryModule } = await import('./inventory.module.js');
    const moduleRef = await this.lazyModuleLoader.load(() => InventoryModule);
    const { InventoryService } = await import('../areas/inventory.service.js');
    return moduleRef.get(InventoryService).stock();
  }
}
