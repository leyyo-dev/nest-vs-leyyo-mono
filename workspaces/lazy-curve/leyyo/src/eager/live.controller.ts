import { Fqn, inject, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { LiveService } from '../areas/live.service.ts';
import { FQN } from '../leyyo/namespace.ts';

/** `GET /eager/live`: the live area (ws). Imported at start with its service and the package. */
@Controller({ path: '/eager/live' })
@Fqn(FQN)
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
