import { Controller, Get } from '@nestjs/common';
import { LazyModuleLoader } from '@nestjs/core';

/** `GET /maintenance`: the maintenance area (croner). */
@Controller('maintenance')
export class MaintenanceController {
  constructor(private readonly lazyModuleLoader: LazyModuleLoader) {}

  /** Loads the maintenance module on the first call (cached after it), then asks its service. */
  @Get()
  async next(): Promise<string> {
    const { MaintenanceModule } = await import('./maintenance.module.js');
    const moduleRef = await this.lazyModuleLoader.load(() => MaintenanceModule);
    const { MaintenanceService } = await import('../areas/maintenance.service.js');
    return moduleRef.get(MaintenanceService).next();
  }
}
