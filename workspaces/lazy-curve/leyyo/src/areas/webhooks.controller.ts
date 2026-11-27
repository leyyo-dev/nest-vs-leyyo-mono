import { catalog, container, Fqn, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../namespace.ts';
import type { WebhooksService } from './webhooks.service.ts';

/** `GET /webhooks`: the webhooks area (ajv). */
@Controller({ path: '/webhooks' })
@Fqn(FQN)
@Public()
export class WebhooksController {
  /** Loads the webhooks unit on the first call, then asks its service. */
  @Get()
  @NoInput()
  @Output('string')
  async accept(): Promise<string> {
    const service = (await catalog.resolve('velo.shop.WebhooksService')) as typeof WebhooksService;
    return container.get(service).accept({ event: 'bike.returned' });
  }
}
