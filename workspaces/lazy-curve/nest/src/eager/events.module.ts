import { Controller, Get, Module } from '@nestjs/common';
import { EventsService } from '../areas/events.service.ts';

/** `GET /events`: the events area (kafkajs). */
@Controller('events')
class EventsController {
  constructor(private readonly events: EventsService) {}

  /** Asks the service of the area. */
  @Get()
  producer(): string {
    return this.events.producer();
  }
}

/** The events area, imported by the application module. */
@Module({ controllers: [EventsController], providers: [EventsService] })
export class EventsModule {}
