import { TypedBody, TypedException, TypedParam, TypedQuery, TypedRoute } from '@nestia/core';
import { Controller } from '@nestjs/common';
import { StockService } from '../../shared/stock.service';
import { BikeRecalledException } from './bike-recalled.exception';
import { StockFrozenException } from './stock-frozen.exception';
import type { OutOfStockBody, Reservation, ReserveBody, Stock, StockPage, StockQuery } from '../v1/stock.types';

/** The stock service after two routes got a new error each: a 423 and a second 409. */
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
  @TypedException<{ message: string }>(423)
  @TypedException<{ message: string }>(404)
  @TypedRoute.Get(':bikeId')
  one(@TypedParam('bikeId') bikeId: string): Stock {
    const row = this.stock.one(bikeId);
    if (row.branch === 'south') {
      throw new StockFrozenException(row.branch);
    }
    return row;
  }

  /** Holds bikes back for an order. */
  @TypedException<{ message: string }>(404)
  @TypedException<OutOfStockBody>(409)
  @TypedRoute.Post('reservations')
  reserve(@TypedBody() body: ReserveBody): Reservation {
    if (body.bikeId === 'road-pro') {
      throw new BikeRecalledException(body.bikeId);
    }
    const reservationId = this.stock.reserve(body.bikeId, body.quantity);
    return { reservationId, bikeId: body.bikeId, quantity: body.quantity };
  }
}
