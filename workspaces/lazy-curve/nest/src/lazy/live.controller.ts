import { Controller, Get } from '@nestjs/common';
import { LazyModuleLoader } from '@nestjs/core';

/** `GET /live`: the live area (ws). */
@Controller('live')
export class LiveController {
  constructor(private readonly lazyModuleLoader: LazyModuleLoader) {}

  /** Loads the live module on the first call (cached after it), then asks its service. */
  @Get()
  async viewers(): Promise<string> {
    const { LiveModule } = await import('./live.module.js');
    const moduleRef = await this.lazyModuleLoader.load(() => LiveModule);
    const { LiveService } = await import('../areas/live.service.js');
    return moduleRef.get(LiveService).viewers();
  }
}
