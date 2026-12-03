import { Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';

/** A route open to everyone, said so with `@Public()` of `@leyyo/security`. */
@Controller({ path: '/ping' })
@Public()
export class PingController {
  /** Answers that the shop is there. */
  @Get()
  @Output('leyyo.core.PlainText')
  ping(): string {
    return 'pong';
  }
}
