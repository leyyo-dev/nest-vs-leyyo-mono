import { Fqn, inject, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { InventoryService } from '../areas/inventory.service.ts';
import { FQN } from '../leyyo/namespace.ts';

/** `GET /eager/inventory`: the inventory area (dataloader). Imported at start with its service and the package. */
@Controller({ path: '/eager/inventory' })
@Fqn(FQN)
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
