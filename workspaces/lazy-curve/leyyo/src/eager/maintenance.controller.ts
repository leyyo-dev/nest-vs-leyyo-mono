import { Fqn, inject, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { MaintenanceService } from '../areas/maintenance.service.ts';
import { FQN } from '../leyyo/namespace.ts';

/** `GET /eager/maintenance`: the maintenance area (croner). Imported at start with its service and the package. */
@Controller({ path: '/eager/maintenance' })
@Fqn(FQN)
@Public()
export class MaintenanceController {
  private readonly _maintenance = inject(MaintenanceService);

  /** Asks the service of the area. */
  @Get()
  @NoInput()
  @Output('string')
  next(): string {
    return this._maintenance.next();
  }
}
