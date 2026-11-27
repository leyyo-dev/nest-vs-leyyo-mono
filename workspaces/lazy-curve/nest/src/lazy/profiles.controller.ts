import { Controller, Get } from '@nestjs/common';
import { LazyModuleLoader } from '@nestjs/core';

/** `GET /profiles`: the profiles area (class-transformer). */
@Controller('profiles')
export class ProfilesController {
  constructor(private readonly lazyModuleLoader: LazyModuleLoader) {}

  /** Loads the profiles module on the first call (cached after it), then asks its service. */
  @Get()
  async show(): Promise<string> {
    const { ProfilesModule } = await import('./profiles.module.js');
    const moduleRef = await this.lazyModuleLoader.load(() => ProfilesModule);
    const { ProfilesService } = await import('../areas/profiles.service.js');
    return moduleRef.get(ProfilesService).show('Ayse');
  }
}
