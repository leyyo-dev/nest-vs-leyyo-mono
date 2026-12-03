import { Inject, InjectLogger, type Logger } from '@leyyo/core';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { OutOfStockError } from './out-of-stock.error.ts';
import type { Reservation, Reserve } from './reserve.dto.ts';
import { ShelfStore } from './shelf.store.ts';
import { StockApi } from './stock.api.ts';

/** How many of every bike the shop has. */
const AVAILABLE = 5;

/** Serves the contract of the stock service. */
@Controller()
@Public()
export class StockController extends StockApi {
  @Inject(ShelfStore)
  private accessor _shelf!: ShelfStore;
  @InjectLogger()
  private accessor _log!: Logger;

  /** Holds bikes back; `bike-broken` is on the shelf of the repairs, whose server is down. */
  override async reserve(input: Reserve): Promise<Reservation> {
    this._log.info('holding bikes back', { reserve: input });
    if (input.sku === 'bike-broken') {
      await this._shelf.lookUp(input.sku);
    }
    if (input.quantity > AVAILABLE) {
      throw new OutOfStockError({ sku: input.sku, available: AVAILABLE });
    }
    return { reservationId: `r-${input.sku}` };
  }
}
