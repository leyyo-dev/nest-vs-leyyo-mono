import { Fqn, inject, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { WebhooksService } from '../areas/webhooks.service.ts';
import { FQN } from '../leyyo/namespace.ts';

/** `GET /eager/webhooks`: the webhooks area (ajv). Imported at start with its service and the package. */
@Controller({ path: '/eager/webhooks' })
@Fqn(FQN)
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
