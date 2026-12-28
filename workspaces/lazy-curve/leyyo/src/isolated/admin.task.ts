import { Fqn, inject, Isolated } from '@leyyo/core';
import { AdminService } from '../areas/admin.service.ts';
import { FQN } from '../leyyo/namespace.ts';

/**
 * The bikes as an xlsx file, run in a worker of its own (`@Isolated()`): each call starts a
 * worker that imports this file, the service and ExcelJS, runs the one call and is terminated.
 * Only the worker imports this file.
 */
@Isolated()
@Fqn(FQN)
export class AdminTask {
  private readonly _admin = inject(AdminService);

  /** Asks the service, in the worker. */
  bikes(): Promise<string> {
    return this._admin.bikes();
  }
}
