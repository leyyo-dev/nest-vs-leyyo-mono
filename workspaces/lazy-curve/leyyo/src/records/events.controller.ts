import { Fqn, inject, Lazy, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { EventsService } from '../areas/events.service.ts';
import { FQN } from '../leyyo/namespace.ts';

/** `GET /events`: the events area (kafkajs). Lazy: mounted from its record; this file, the service and the package load on the first call. */
@Controller({ path: '/events' })
@Fqn(FQN)
@Lazy()
@Public()
export class EventsController {
  private readonly _events = inject(EventsService);

  /** Asks the service of the area. */
  @Get()
  @NoInput()
  @Output('string')
  producer(): string {
    return this._events.producer();
  }
}
