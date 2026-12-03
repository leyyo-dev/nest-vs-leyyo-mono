import { Inject, InjectLogger, type Logger } from '@leyyo/core';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import {
  InventoryApi,
  OutOfStockError,
  SkuNotFoundError,
  SkuRetiredError,
  type Reservation,
  type Reserve,
  type Sku,
  type Stock,
} from '@leyyo/nest-vs-leyyo-sdk-leyyo-inventory-sdk/new-error';
import { StockBook } from '../../stock/stock-book.service.ts';

/** Serves the contract of the inventory service, after reservations gained `SkuRetiredError`. */
@Controller()
@Public()
export class InventoryController extends InventoryApi {
  @Inject(StockBook)
  private accessor _book!: StockBook;
  @InjectLogger()
  private accessor _log!: Logger;

  /** How many of an article are left. */
  override async one(input: Sku): Promise<Stock> {
    const row = await this._book.find(input.sku);
    if (row === undefined) {
      throw new SkuNotFoundError({ sku: input.sku });
    }
    return { sku: row.sku, available: row.available };
  }

  /** Holds articles back for an order. */
  override async reserve(input: Reserve): Promise<Reservation> {
    this._log.info('reserving', { sku: input.sku });
    if (input.sku === 'retired-fixie') {
      throw new SkuRetiredError({ sku: input.sku, replacedBy: 'city-e' });
    }
    const row = await this._book.find(input.sku);
    if (row === undefined) {
      throw new SkuNotFoundError({ sku: input.sku });
    }
    if (row.available < input.quantity) {
      throw new OutOfStockError({ sku: input.sku, available: row.available });
    }
    return { reservationId: this._book.hold(), sku: input.sku, quantity: input.quantity };
  }
}
