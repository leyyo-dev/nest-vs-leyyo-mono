import { Inject } from '@leyyo/core';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import {
  InventoryApi,
  type Reservation,
  type Reserve,
  type Sku,
  type Stock,
} from '@leyyo/nest-vs-leyyo-sdk-leyyo-inventory-sdk';
import { CentralInventoryRemote } from './central-inventory.remote.ts';

/** A regional inventory: it serves the same contract and asks the central inventory, catching nothing. */
@Controller()
@Public()
export class RegionalController extends InventoryApi {
  @Inject(CentralInventoryRemote)
  private accessor _central!: CentralInventoryRemote;

  /** How many of an article are left, as the central inventory says. */
  override one(input: Sku): Promise<Stock> {
    return this._central.one({ sku: input.sku });
  }

  /** Holds articles back at the central inventory. */
  override reserve(input: Reserve): Promise<Reservation> {
    return this._central.reserve({ sku: input.sku, quantity: input.quantity });
  }
}
