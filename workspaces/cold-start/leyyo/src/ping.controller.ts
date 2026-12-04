import { Fqn, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from './shop/namespace.ts';

/** `GET /ping`: the first answer of a start, touching no resource. */
@Controller({ path: '/ping' })
@Fqn(FQN)
@Public()
export class PingController {
  /** Answers at once. */
  @Get()
  @NoInput()
  @Output('string')
  ping(): string {
    return 'pong';
  }
}
