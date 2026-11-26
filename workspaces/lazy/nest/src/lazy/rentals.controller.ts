import { Controller, Get } from '@nestjs/common';
import { LazyModuleLoader } from '@nestjs/core';

/** `GET /rentals`: the return date of a rental. */
@Controller('rentals')
export class RentalsController {
  constructor(private readonly lazyModuleLoader: LazyModuleLoader) {}

  /** Loads the rentals module on the first call (cached after it), then asks its service. */
  @Get()
  async dueDate(): Promise<string> {
    const { RentalsModule } = await import('./rentals.module.js');
    const moduleRef = await this.lazyModuleLoader.load(() => RentalsModule);
    const { RentalsService } = await import('../areas/rentals.service.js');
    return moduleRef.get(RentalsService).dueDate('2026-11-27T10:00:00Z', 3);
  }
}
