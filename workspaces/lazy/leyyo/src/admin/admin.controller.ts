import { Fqn, lazyEntry, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../leyyo/namespace.ts';
import type { AdminService } from './admin.service.ts';

/** The service of the admin unit, imported by the first call that asks for it. */
const admin = lazyEntry<AdminService>('velo.shop.AdminService');

/** `GET /units/admin`: the bikes as a spreadsheet. */
@Controller({ path: '/units/admin' })
@Fqn(FQN)
@Public()
export class AdminController {
  /** Loads the admin unit on the first call, then asks its service. */
  @Get()
  @NoInput()
  @Output('string')
  async bikes(): Promise<string> {
    return (await admin.get()).bikes();
  }
}
