import { Fqn, inject, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { BackupsService } from '../areas/backups.service.ts';
import { FQN } from '../leyyo/namespace.ts';

/** `GET /eager/backups`: the backups area (fflate). Imported at start with its service and the package. */
@Controller({ path: '/eager/backups' })
@Fqn(FQN)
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
