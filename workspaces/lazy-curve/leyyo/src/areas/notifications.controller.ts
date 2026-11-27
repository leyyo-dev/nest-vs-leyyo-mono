import { catalog, container, Fqn, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../namespace.ts';
import type { NotificationsService } from './notifications.service.ts';

/** `GET /notifications`: the notifications area (nodemailer). */
@Controller({ path: '/notifications' })
@Fqn(FQN)
@Public()
export class NotificationsController {
  /** Loads the notifications unit on the first call, then asks its service. */
  @Get()
  @NoInput()
  @Output('string')
  async remind(): Promise<string> {
    const service = (await catalog.resolve(
      'velo.shop.NotificationsService',
    )) as typeof NotificationsService;
    return container.get(service).remind('rider@velo.example');
  }
}
