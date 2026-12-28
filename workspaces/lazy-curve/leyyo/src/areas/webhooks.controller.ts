import { Fqn, lazyEntry, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../leyyo/namespace.ts';
import type { WebhooksService } from './webhooks.service.ts';

/** The service of the webhooks unit, imported by the first call that asks for it. */
const webhooks = lazyEntry<WebhooksService>('velo.shop.WebhooksService');

/** `GET /units/webhooks`: the webhooks area (ajv). */
@Controller({ path: '/units/webhooks' })
@Fqn(FQN)
@Public()
export class WebhooksController {
  /** Loads the webhooks unit on the first call, then asks its service. */
  @Get()
  @NoInput()
  @Output('string')
  async accept(): Promise<string> {
    return (await webhooks.get()).accept({ event: 'bike.returned' });
  }
}
