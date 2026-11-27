import { catalog, container, Fqn, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../namespace.ts';
import type { EventsService } from './events.service.ts';

/** `GET /events`: the events area (kafkajs). */
@Controller({ path: '/events' })
@Fqn(FQN)
@Public()
export class EventsController {
  /** Loads the events unit on the first call, then asks its service. */
  @Get()
  @NoInput()
  @Output('string')
  async producer(): Promise<string> {
    const service = (await catalog.resolve('velo.shop.EventsService')) as typeof EventsService;
    return container.get(service).producer();
  }
}
