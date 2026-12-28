import { Fqn, inject, Lazy, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { InventoryService } from '../areas/inventory.service.ts';
import { FQN } from '../leyyo/namespace.ts';

/** `GET /inventory`: the inventory area (dataloader). Lazy: mounted from its record; this file, the service and the package load on the first call. */
@Controller({ path: '/inventory' })
@Fqn(FQN)
@Lazy()
@Public()
export class InventoryController {
  private readonly _inventory = inject(InventoryService);

  /** Asks the service of the area. */
  @Get()
  @NoInput()
  @Output('string')
  stock(): Promise<string> {
    return this._inventory.stock();
  }
}
