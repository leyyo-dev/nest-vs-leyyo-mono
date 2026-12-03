import { TypedBody, TypedException, TypedParam, TypedQuery, TypedRoute } from '@nestia/core';
import { Controller } from '@nestjs/common';
import { StockService } from '../../shared/stock.service';
import type { OutOfStockBody, Reservation, ReserveBody, Stock, StockPage, StockQuery } from '../v1/stock.types';

/** The stock service after the route of a reservation moved to `POST /stock/holds`. */
@Controller('stock')
export class StockController {
  constructor(private readonly stock: StockService) {}

  /** The stock, a page at a time. */
  @TypedRoute.Get()
  list(@TypedQuery() query: StockQuery): StockPage {
    const rows = this.stock.list(query.branch);
    const limit = query.limit ?? 20;
    const offset = query.offset ?? 0;
    return {
      items: rows.slice(offset, offset + limit),
      pagination: { limit, offset, total: rows.length },
    };
  }

  /** The stock of a bike. */
  @TypedException<{ message: string }>(404)
  @TypedRoute.Get(':bikeId')
  one(@TypedParam('bikeId') bikeId: string): Stock {
    return this.stock.one(bikeId);
  }

  /** Holds bikes back for an order. */
  @TypedException<{ message: string }>(404)
  @TypedException<OutOfStockBody>(409)
  @TypedRoute.Post('holds')
  reserve(@TypedBody() body: ReserveBody): Reservation {
    const reservationId = this.stock.reserve(body.bikeId, body.quantity);
    return { reservationId, bikeId: body.bikeId, quantity: body.quantity };
  }
}
