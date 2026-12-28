import { Fqn, inject, Lazy, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { NotificationsService } from '../areas/notifications.service.ts';
import { FQN } from '../leyyo/namespace.ts';

/** `GET /notifications`: the notifications area (nodemailer). Lazy: mounted from its record; this file, the service and the package load on the first call. */
@Controller({ path: '/notifications' })
@Fqn(FQN)
@Lazy()
@Public()
export class NotificationsController {
  private readonly _notifications = inject(NotificationsService);

  /** Asks the service of the area. */
  @Get()
  @NoInput()
  @Output('string')
  remind(): Promise<string> {
    return this._notifications.remind('rider@velo.example');
  }
}
