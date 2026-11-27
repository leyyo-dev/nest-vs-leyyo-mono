import { catalog, container, Fqn, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../namespace.ts';
import type { InventoryService } from './inventory.service.ts';

/** `GET /inventory`: the inventory area (dataloader). */
@Controller({ path: '/inventory' })
@Fqn(FQN)
@Public()
export class InventoryController {
  /** Loads the inventory unit on the first call, then asks its service. */
  @Get()
  @NoInput()
  @Output('string')
  async stock(): Promise<string> {
    const service = (await catalog.resolve(
      'velo.shop.InventoryService',
    )) as typeof InventoryService;
    return container.get(service).stock();
  }
}
