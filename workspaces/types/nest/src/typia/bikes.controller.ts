import { TypedBody, TypedRoute } from '@nestia/core';
import { Controller } from '@nestjs/common';
import { receiptOf, type ImportReceipt } from '../import-receipt.ts';
import { ShopStock, type StockBike, type StockPage } from '../shop-stock.ts';
import type { Bike, Page } from './shop.ts';

/** The bikes of the web shop, listed and imported as pages; the types are the rules. */
@Controller('bikes')
export class BikesController {
  constructor(private readonly _stock: ShopStock) {}

  /** A page of bikes; the handler returns the stock records as they are, `costCents` included. */
  @TypedRoute.Get()
  list(): Page<Bike> {
    const page: StockPage<StockBike> = this._stock.pageOf(this._stock.bikes);
    return page;
  }

  /** Takes a page of bikes from another shop. */
  @TypedRoute.Post('import')
  import(@TypedBody() page: Page<Bike>): ImportReceipt {
    return receiptOf(page.items);
  }
}
