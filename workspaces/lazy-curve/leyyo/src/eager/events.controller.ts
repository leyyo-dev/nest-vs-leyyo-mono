import { Fqn, inject, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { EventsService } from '../areas/events.service.ts';
import { FQN } from '../leyyo/namespace.ts';

/** `GET /eager/events`: the events area (kafkajs). Imported at start with its service and the package. */
@Controller({ path: '/eager/events' })
@Fqn(FQN)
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
