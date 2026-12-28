import { Fqn, inject, Lazy, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { MaintenanceService } from '../areas/maintenance.service.ts';
import { FQN } from '../leyyo/namespace.ts';

/** `GET /maintenance`: the maintenance area (croner). Lazy: mounted from its record; this file, the service and the package load on the first call. */
@Controller({ path: '/maintenance' })
@Fqn(FQN)
@Lazy()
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
