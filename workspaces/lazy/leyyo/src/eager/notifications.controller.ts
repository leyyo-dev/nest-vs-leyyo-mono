import { Fqn, inject, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { NotificationsService } from '../notifications/notifications.service.ts';
import { FQN } from '../leyyo/namespace.ts';

/** `GET /eager/notifications`: a reminder mail. Eager: imported at start with its service and the package. */
@Controller({ path: '/eager/notifications' })
@Fqn(FQN)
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
