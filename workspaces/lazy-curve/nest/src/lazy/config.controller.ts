import { Controller, Get } from '@nestjs/common';
import { LazyModuleLoader } from '@nestjs/core';

/** `GET /config`: the config area (yaml). */
@Controller('config')
export class ConfigController {
  constructor(private readonly lazyModuleLoader: LazyModuleLoader) {}

  /** Loads the config module on the first call (cached after it), then asks its service. */
  @Get()
  async document(): Promise<string> {
    const { ConfigModule } = await import('./config.module.js');
    const moduleRef = await this.lazyModuleLoader.load(() => ConfigModule);
    const { ConfigService } = await import('../areas/config.service.js');
    return moduleRef.get(ConfigService).document();
  }
}
