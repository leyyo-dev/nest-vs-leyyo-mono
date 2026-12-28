import { Fqn, NoInput, Output, ServiceUnavailableError } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller, httpServer } from '@leyyo/server';
import { FQN } from './leyyo/namespace.ts';

/**
 * `GET /ping`: the first answer of a start, touching no feature area. It answers 503 while the
 * warm-up of `SERVER_SHOULD_WARM_UP` runs, as the startup probe of `@leyyo/app-infra` does, so a
 * start ends where Kubernetes would send the first request (nvl-1053); NestJS makes its providers
 * before it listens, so its `/ping` is ready at its first answer.
 */
@Controller({ path: '/ping' })
@Fqn(FQN)
@Public()
export class PingController {
  /** Answers at once. */
  @Get()
  @NoInput()
  @Output('string')
  ping(): string {
    if (!httpServer.isWarm) {
      throw new ServiceUnavailableError();
    }
    return 'pong';
  }
}
