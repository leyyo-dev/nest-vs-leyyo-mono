import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ListStockQuery } from '../v1/list-stock.query.ts';
import { ReserveDto } from '../v1/reserve.dto.ts';
import type { Page, Reservation, Stock } from '../v1/stock.interface.ts';
import { StockService } from '../v1/stock.service.ts';
import { BikeRecalledException } from './bike-recalled.exception.ts';
import { StockFrozenException } from './stock-frozen.exception.ts';

/** The stock service after two routes got a new error each: a 423 and a second 409. */
@Controller('stock')
export class StockController {
  constructor(private readonly stock: StockService) {}

  /** The stock, a page at a time. */
  @Get()
  list(@Query() query: ListStockQuery): Page<Stock> {
    const rows = this.stock.list(query.branch);
    return {
      items: rows.slice(query.offset, query.offset + query.limit),
      pagination: { limit: query.limit, offset: query.offset, total: rows.length },
    };
  }

  /** The stock of a bike; the south branch is counting its stock. */
  @Get(':bikeId')
  one(@Param('bikeId') bikeId: string): Stock {
    const row = this.stock.one(bikeId);
    if (row.branch === 'south') {
      throw new StockFrozenException(row.branch);
    }
    return row;
  }

  /** Holds bikes back for an order; `road-pro` is recalled. */
  @Post('reservations')
  reserve(@Body() body: ReserveDto): Reservation {
    if (body.bikeId === 'road-pro') {
      throw new BikeRecalledException(body.bikeId);
    }
    const reservationId = this.stock.reserve(body.bikeId, body.quantity);
    return { reservationId, bikeId: body.bikeId, quantity: body.quantity };
  }
}
