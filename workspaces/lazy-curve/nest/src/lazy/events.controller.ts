import { Controller, Get } from '@nestjs/common';
import { LazyModuleLoader } from '@nestjs/core';

/** `GET /events`: the events area (kafkajs). */
@Controller('events')
export class EventsController {
  constructor(private readonly lazyModuleLoader: LazyModuleLoader) {}

  /** Loads the events module on the first call (cached after it), then asks its service. */
  @Get()
  async producer(): Promise<string> {
    const { EventsModule } = await import('./events.module.js');
    const moduleRef = await this.lazyModuleLoader.load(() => EventsModule);
    const { EventsService } = await import('../areas/events.service.js');
    return moduleRef.get(EventsService).producer();
  }
}
