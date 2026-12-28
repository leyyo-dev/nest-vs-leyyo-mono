import { Fqn, inject, Lazy, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { BackupsService } from '../areas/backups.service.ts';
import { FQN } from '../leyyo/namespace.ts';

/** `GET /backups`: the backups area (fflate). Lazy: mounted from its record; this file, the service and the package load on the first call. */
@Controller({ path: '/backups' })
@Fqn(FQN)
@Lazy()
@Public()
export class BackupsController {
  private readonly _backups = inject(BackupsService);

  /** Asks the service of the area. */
  @Get()
  @NoInput()
  @Output('string')
  pack(): string {
    return this._backups.pack();
  }
}
