import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse } from '@nestjs/swagger';
import { ApiPaginatedResponse } from './api-paginated-response.ts';
import { CustomerDto } from './customer.dto.ts';
import { CustomerPageDto, PaginatedDto } from './paginated.dto.ts';
import { ShopStock, type StockCustomer, type StockPage } from './shop-stock.ts';

/** The customers of the web shop, listed as a page. */
@Controller('customers')
export class CustomersController {
  constructor(private readonly _stock: ShopStock) {}

  /** A page of customers, documented by the named page class; the stock records as they are. */
  @Get()
  @ApiOkResponse({ type: CustomerPageDto })
  list(): StockPage<StockCustomer> {
    return this._page();
  }

  /** The same page, documented by the factory's class used in place. */
  @Get('inline')
  @ApiOkResponse({ type: PaginatedDto(CustomerDto) })
  inline(): StockPage<StockCustomer> {
    return this._page();
  }

  /** The same page, documented with the generic-answer recipe of the documentation. */
  @Get('recipe')
  @ApiPaginatedResponse(CustomerDto)
  recipe(): StockPage<StockCustomer> {
    return this._page();
  }

  private _page(): StockPage<StockCustomer> {
    return this._stock.pageOf(this._stock.customers);
  }
}
