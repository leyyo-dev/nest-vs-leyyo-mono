import { Fqn, lazyEntry, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../leyyo/namespace.ts';
import type { EventsService } from './events.service.ts';

/** The service of the events unit, imported by the first call that asks for it. */
const events = lazyEntry<EventsService>('velo.shop.EventsService');

/** `GET /units/events`: the events area (kafkajs). */
@Controller({ path: '/units/events' })
@Fqn(FQN)
@Public()
export class EventsController {
  /** Loads the events unit on the first call, then asks its service. */
  @Get()
  @NoInput()
  @Output('string')
  async producer(): Promise<string> {
    return (await events.get()).producer();
  }
}
