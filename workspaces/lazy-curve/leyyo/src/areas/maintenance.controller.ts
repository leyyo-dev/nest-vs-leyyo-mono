import { Fqn, lazyEntry, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../leyyo/namespace.ts';
import type { MaintenanceService } from './maintenance.service.ts';

/** The service of the maintenance unit, imported by the first call that asks for it. */
const maintenance = lazyEntry<MaintenanceService>('velo.shop.MaintenanceService');

/** `GET /units/maintenance`: the maintenance area (croner). */
@Controller({ path: '/units/maintenance' })
@Fqn(FQN)
@Public()
export class MaintenanceController {
  /** Loads the maintenance unit on the first call, then asks its service. */
  @Get()
  @NoInput()
  @Output('string')
  async next(): Promise<string> {
    return (await maintenance.get()).next();
  }
}
