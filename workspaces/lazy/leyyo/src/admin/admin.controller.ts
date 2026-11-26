import { catalog, container, Fqn, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../namespace.ts';
import type { AdminService } from './admin.service.ts';

/** `GET /admin`: the bikes as a spreadsheet. */
@Controller({ path: '/admin' })
@Fqn(FQN)
@Public()
export class AdminController {
  /** Loads the admin unit on the first call, then asks its service. */
  @Get()
  @NoInput()
  @Output('string')
  async bikes(): Promise<string> {
    const service = (await catalog.resolve('velo.shop.AdminService')) as typeof AdminService;
    return container.get(service).bikes();
  }
}
