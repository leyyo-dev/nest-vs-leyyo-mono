import { NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';

/** How long the slow report takes. */
const SLOW_MS = 2_000;

/** A report that takes two seconds: the request in flight of A28. */
@Controller({ path: '/slow' })
@Public()
export class SlowController {
  /** Answers after two seconds. */
  @Get()
  @NoInput()
  @Output('string')
  async report(): Promise<string> {
    await new Promise((resolve) => setTimeout(resolve, SLOW_MS));
    return 'done';
  }
}
