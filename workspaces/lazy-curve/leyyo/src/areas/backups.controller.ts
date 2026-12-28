import { Fqn, lazyEntry, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../leyyo/namespace.ts';
import type { BackupsService } from './backups.service.ts';

/** The service of the backups unit, imported by the first call that asks for it. */
const backups = lazyEntry<BackupsService>('velo.shop.BackupsService');

/** `GET /units/backups`: the backups area (fflate). */
@Controller({ path: '/units/backups' })
@Fqn(FQN)
@Public()
export class BackupsController {
  /** Loads the backups unit on the first call, then asks its service. */
  @Get()
  @NoInput()
  @Output('string')
  async pack(): Promise<string> {
    return (await backups.get()).pack();
  }
}
