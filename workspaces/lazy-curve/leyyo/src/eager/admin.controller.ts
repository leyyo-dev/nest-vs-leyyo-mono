import { Fqn, inject, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { AdminService } from '../areas/admin.service.ts';
import { FQN } from '../leyyo/namespace.ts';

/** `GET /eager/admin`: the admin area (exceljs). Imported at start with its service and the package. */
@Controller({ path: '/eager/admin' })
@Fqn(FQN)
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
