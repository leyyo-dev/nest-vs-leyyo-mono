import { Controller, Get, Module } from '@nestjs/common';
import { LiveService } from '../areas/live.service.ts';

/** `GET /live`: the live area (ws). */
@Controller('live')
class LiveController {
  constructor(private readonly live: LiveService) {}

  /** Asks the service of the area. */
  @Get()
  viewers(): string {
    return this.live.viewers();
  }
}

/** The live area, imported by the application module. */
@Module({ controllers: [LiveController], providers: [LiveService] })
export class LiveModule {}
