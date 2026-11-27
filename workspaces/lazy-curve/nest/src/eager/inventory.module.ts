import { Controller, Get, Module } from '@nestjs/common';
import { InventoryService } from '../areas/inventory.service.ts';

/** `GET /inventory`: the inventory area (dataloader). */
@Controller('inventory')
class InventoryController {
  constructor(private readonly inventory: InventoryService) {}

  /** Asks the service of the area. */
  @Get()
  stock(): Promise<string> {
    return this.inventory.stock();
  }
}

/** The inventory area, imported by the application module. */
@Module({ controllers: [InventoryController], providers: [InventoryService] })
export class InventoryModule {}
