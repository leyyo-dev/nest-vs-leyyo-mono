import { Controller, Get } from '@nestjs/common';
import { LazyModuleLoader } from '@nestjs/core';

/** `GET /settings`: the settings area (smol-toml). */
@Controller('settings')
export class SettingsController {
  constructor(private readonly lazyModuleLoader: LazyModuleLoader) {}

  /** Loads the settings module on the first call (cached after it), then asks its service. */
  @Get()
  async read(): Promise<string> {
    const { SettingsModule } = await import('./settings.module.js');
    const moduleRef = await this.lazyModuleLoader.load(() => SettingsModule);
    const { SettingsService } = await import('../areas/settings.service.js');
    return moduleRef.get(SettingsService).read();
  }
}
