import { Controller, Get } from '@nestjs/common';
import { LazyModuleLoader } from '@nestjs/core';

/** `GET /backups`: the backups area (fflate). */
@Controller('backups')
export class BackupsController {
  constructor(private readonly lazyModuleLoader: LazyModuleLoader) {}

  /** Loads the backups module on the first call (cached after it), then asks its service. */
  @Get()
  async pack(): Promise<string> {
    const { BackupsModule } = await import('./backups.module.js');
    const moduleRef = await this.lazyModuleLoader.load(() => BackupsModule);
    const { BackupsService } = await import('../areas/backups.service.js');
    return moduleRef.get(BackupsService).pack();
  }
}
