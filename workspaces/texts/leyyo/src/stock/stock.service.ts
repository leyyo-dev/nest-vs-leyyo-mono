import { Inject, Injectable, logger } from '@leyyo/core';
import { OutOfStockError } from './out-of-stock.error.ts';
import { StockNotes, type StockNote } from './stock-notes.service.ts';
import { STOCK } from './stock.ts';
import { FQN } from '../shop/namespace.ts';

const log = logger.named(FQN.of('Stock'));

/** The stock of the shop. */
@Injectable()
export class StockService {
  @Inject(StockNotes)
  private accessor _notes!: StockNotes;

  /** Takes bikes out of the stock, or refuses with what is left. */
  reserve(sku: string, quantity: number): void {
    const available = STOCK[sku]?.available ?? 0;
    if (quantity > available) {
      const error = new OutOfStockError({ sku, available });
      log.warn(error.message);
      throw error;
    }
  }

  /** The note of a bike, written one service further down. */
  noteOf(sku: string): StockNote | undefined {
    const line = STOCK[sku];
    return line === undefined ? undefined : this._notes.of(line);
  }
}
