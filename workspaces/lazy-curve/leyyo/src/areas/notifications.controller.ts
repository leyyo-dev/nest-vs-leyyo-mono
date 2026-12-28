import { Fqn, lazyEntry, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../leyyo/namespace.ts';
import type { NotificationsService } from './notifications.service.ts';

/** The service of the notifications unit, imported by the first call that asks for it. */
const notifications = lazyEntry<NotificationsService>('velo.shop.NotificationsService');

/** `GET /units/notifications`: the notifications area (nodemailer). */
@Controller({ path: '/units/notifications' })
@Fqn(FQN)
@Public()
export class NotificationsController {
  /** Loads the notifications unit on the first call, then asks its service. */
  @Get()
  @NoInput()
  @Output('string')
  async remind(): Promise<string> {
    return (await notifications.get()).remind('rider@velo.example');
  }
}
