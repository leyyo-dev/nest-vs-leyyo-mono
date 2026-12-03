import { TypedRoute } from '@nestia/core';
import { Controller } from '@nestjs/common';
import { ShopStock, type StockCustomer, type StockPage } from '../shop-stock.ts';
import type { Customer, Page } from './shop.ts';

/** The customers of the web shop, listed as a page. */
@Controller('customers')
export class CustomersController {
  constructor(private readonly _stock: ShopStock) {}

  /** A page of customers; the handler returns the stock records, `passwordHash` included. */
  @TypedRoute.Get()
  list(): Page<Customer> {
    const page: StockPage<StockCustomer> = this._stock.pageOf(this._stock.customers);
    return page;
  }
}
