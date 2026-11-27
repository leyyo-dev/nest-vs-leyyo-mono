import { Module } from '@nestjs/common';
import { EventsService } from '../areas/events.service.ts';

/** The events area, loaded by `LazyModuleLoader`; it has no controllers. */
@Module({ providers: [EventsService] })
export class EventsModule {}
