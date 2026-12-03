import { generic, Inject, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { CustomerDto } from './customer.dto.ts';
import { PageDto } from './page.dto.ts';
import { ShopStock, type StockCustomer, type StockPage } from './shop-stock.ts';

/** The customers of the web shop, listed as a page. */
@Controller({ path: '/customers' })
@Public()
export class CustomersController {
  @Inject(ShopStock)
  private accessor _stock!: ShopStock;

  /** A page of customers; the handler returns the stock records, `passwordHash` included. */
  @Get()
  @Output(generic(PageDto, CustomerDto))
  list(): StockPage<StockCustomer> {
    return this._stock.pageOf(this._stock.customers);
  }
}
