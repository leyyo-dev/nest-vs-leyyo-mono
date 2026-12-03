import { Inject, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { Seen } from './seen.ts';

/** Shows the suite what the listener, the worker and the scheduler did. */
@Controller({ path: '/seen' })
@Public()
export class SeenController {
  @Inject(Seen)
  private accessor _seen!: Seen;

  /** The counts so far. */
  @Get()
  @NoInput()
  @Output('unknown')
  read(): Seen {
    return this._seen;
  }
}
