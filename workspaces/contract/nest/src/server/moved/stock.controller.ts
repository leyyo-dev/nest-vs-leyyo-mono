import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ListStockQuery } from '../v1/list-stock.query.ts';
import { ReserveDto } from '../v1/reserve.dto.ts';
import type { Page, Reservation, Stock } from '../v1/stock.interface.ts';
import { StockService } from '../v1/stock.service.ts';

/** The stock service after the route of a reservation moved to `POST /stock/holds`. */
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

  /** The stock of a bike. */
  @Get(':bikeId')
  one(@Param('bikeId') bikeId: string): Stock {
    return this.stock.one(bikeId);
  }

  /** Holds bikes back for an order. */
  @Post('holds')
  reserve(@Body() body: ReserveDto): Reservation {
    const reservationId = this.stock.reserve(body.bikeId, body.quantity);
    return { reservationId, bikeId: body.bikeId, quantity: body.quantity };
  }
}
