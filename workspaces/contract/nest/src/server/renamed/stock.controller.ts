import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ListStockQuery } from '../v1/list-stock.query.ts';
import { ReserveDto } from '../v1/reserve.dto.ts';
import type { Page, Reservation } from '../v1/stock.interface.ts';
import { StockService, type StockRow } from '../v1/stock.service.ts';
import type { Stock } from './stock.interface.ts';

const toStock = (row: StockRow): Stock => ({
  bikeId: row.bikeId,
  branch: row.branch,
  available: row.quantity,
});

/** The stock service after `quantity` of the stock was renamed to `available`. */
@Controller('stock')
export class StockController {
  constructor(private readonly stock: StockService) {}

  /** The stock, a page at a time. */
  @Get()
  list(@Query() query: ListStockQuery): Page<Stock> {
    const rows = this.stock.list(query.branch);
    return {
      items: rows.slice(query.offset, query.offset + query.limit).map(toStock),
      pagination: { limit: query.limit, offset: query.offset, total: rows.length },
    };
  }

  /** The stock of a bike. */
  @Get(':bikeId')
  one(@Param('bikeId') bikeId: string): Stock {
    return toStock(this.stock.one(bikeId));
  }

  /** Holds bikes back for an order. */
  @Post('reservations')
  reserve(@Body() body: ReserveDto): Reservation {
    const reservationId = this.stock.reserve(body.bikeId, body.quantity);
    return { reservationId, bikeId: body.bikeId, quantity: body.quantity };
  }
}
