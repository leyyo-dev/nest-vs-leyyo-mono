import { Fqn, inject, Lazy, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { WebhooksService } from '../areas/webhooks.service.ts';
import { FQN } from '../leyyo/namespace.ts';

/** `GET /webhooks`: the webhooks area (ajv). Lazy: mounted from its record; this file, the service and the package load on the first call. */
@Controller({ path: '/webhooks' })
@Fqn(FQN)
@Lazy()
@Public()
export class WebhooksController {
  private readonly _webhooks = inject(WebhooksService);

  /** Asks the service of the area. */
  @Get()
  @NoInput()
  @Output('string')
  accept(): string {
    return this._webhooks.accept({ event: 'bike.returned' });
  }
}
