import { Inject, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { Trail, type Seen } from './trail.ts';

/** Shows the trail of the service to the scenario suite. */
@Controller({ path: '/trail' })
@Public()
export class TrailController {
  @Inject(Trail)
  private accessor _trail!: Trail;

  /** What the hops of this service noted so far. */
  @Get()
  @NoInput()
  @Output('unknown')
  seen(): readonly Seen[] {
    return this._trail.seen;
  }
}
