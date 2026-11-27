import { Controller, Get, Module } from '@nestjs/common';
import { SettingsService } from '../areas/settings.service.ts';

/** `GET /settings`: the settings area (smol-toml). */
@Controller('settings')
class SettingsController {
  constructor(private readonly settings: SettingsService) {}

  /** Asks the service of the area. */
  @Get()
  read(): string {
    return this.settings.read();
  }
}

/** The settings area, imported by the application module. */
@Module({ controllers: [SettingsController], providers: [SettingsService] })
export class SettingsModule {}
