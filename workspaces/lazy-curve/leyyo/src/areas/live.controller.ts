import { Fqn, lazyEntry, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../leyyo/namespace.ts';
import type { LiveService } from './live.service.ts';

/** The service of the live unit, imported by the first call that asks for it. */
const live = lazyEntry<LiveService>('velo.shop.LiveService');

/** `GET /units/live`: the live area (ws). */
@Controller({ path: '/units/live' })
@Fqn(FQN)
@Public()
export class LiveController {
  /** Loads the live unit on the first call, then asks its service. */
  @Get()
  @NoInput()
  @Output('string')
  async viewers(): Promise<string> {
    return (await live.get()).viewers();
  }
}
