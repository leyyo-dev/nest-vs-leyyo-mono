import { catalog, container, Fqn, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../namespace.ts';
import type { BackupsService } from './backups.service.ts';

/** `GET /backups`: the backups area (fflate). */
@Controller({ path: '/backups' })
@Fqn(FQN)
@Public()
export class BackupsController {
  /** Loads the backups unit on the first call, then asks its service. */
  @Get()
  @NoInput()
  @Output('string')
  async pack(): Promise<string> {
    const service = (await catalog.resolve('velo.shop.BackupsService')) as typeof BackupsService;
    return container.get(service).pack();
  }
}
