import { Fqn, inject, Lazy, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { LiveService } from '../areas/live.service.ts';
import { FQN } from '../leyyo/namespace.ts';

/** `GET /live`: the live area (ws). Lazy: mounted from its record; this file, the service and the package load on the first call. */
@Controller({ path: '/live' })
@Fqn(FQN)
@Lazy()
@Public()
export class LiveController {
  private readonly _live = inject(LiveService);

  /** Asks the service of the area. */
  @Get()
  @NoInput()
  @Output('string')
  viewers(): string {
    return this._live.viewers();
  }
}
