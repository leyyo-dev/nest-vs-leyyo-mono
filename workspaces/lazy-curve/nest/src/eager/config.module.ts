import { Controller, Get, Module } from '@nestjs/common';
import { ConfigService } from '../areas/config.service.ts';

/** `GET /config`: the config area (yaml). */
@Controller('config')
class ConfigController {
  constructor(private readonly config: ConfigService) {}

  /** Asks the service of the area. */
  @Get()
  document(): string {
    return this.config.document();
  }
}

/** The config area, imported by the application module. */
@Module({ controllers: [ConfigController], providers: [ConfigService] })
export class ConfigModule {}
