import { Fqn, lazyEntry, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../leyyo/namespace.ts';
import type { InventoryService } from './inventory.service.ts';

/** The service of the inventory unit, imported by the first call that asks for it. */
const inventory = lazyEntry<InventoryService>('velo.shop.InventoryService');

/** `GET /units/inventory`: the inventory area (dataloader). */
@Controller({ path: '/units/inventory' })
@Fqn(FQN)
@Public()
export class InventoryController {
  /** Loads the inventory unit on the first call, then asks its service. */
  @Get()
  @NoInput()
  @Output('string')
  async stock(): Promise<string> {
    return (await inventory.get()).stock();
  }
}
