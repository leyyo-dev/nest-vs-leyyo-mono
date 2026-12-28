import { Fqn, inject, Lazy, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { AdminService } from '../areas/admin.service.ts';
import { FQN } from '../leyyo/namespace.ts';

/** `GET /admin`: the admin area (exceljs). Lazy: mounted from its record; this file, the service and the package load on the first call. */
@Controller({ path: '/admin' })
@Fqn(FQN)
@Lazy()
@Public()
export class AdminController {
  private readonly _admin = inject(AdminService);

  /** Asks the service of the area. */
  @Get()
  @NoInput()
  @Output('string')
  bikes(): Promise<string> {
    return this._admin.bikes();
  }
}
