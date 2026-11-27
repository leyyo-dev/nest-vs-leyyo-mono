import { catalog, container, Fqn, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../namespace.ts';
import type { MaintenanceService } from './maintenance.service.ts';

/** `GET /maintenance`: the maintenance area (croner). */
@Controller({ path: '/maintenance' })
@Fqn(FQN)
@Public()
export class MaintenanceController {
  /** Loads the maintenance unit on the first call, then asks its service. */
  @Get()
  @NoInput()
  @Output('string')
  async next(): Promise<string> {
    const service = (await catalog.resolve(
      'velo.shop.MaintenanceService',
    )) as typeof MaintenanceService;
    return container.get(service).next();
  }
}
