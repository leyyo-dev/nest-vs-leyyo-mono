import { Input, Output } from '@leyyo/core';
import { contract, Get, HttpApi, HttpList, Post, Throws } from '@leyyo/common-http';
import { BikeIdDto } from '../v1/bike-id.dto.ts';
import { BikeNotFoundError } from '../v1/bike-not-found.error.ts';
import { BikeRecalledError } from './bike-recalled.error.ts';
import { OutOfStockError } from '../v1/out-of-stock.error.ts';
import { ReservationDto } from '../v1/reservation.dto.ts';
import { ReserveDto } from '../v1/reserve.dto.ts';
import { StockQueryDto } from '../v1/stock-query.dto.ts';
import { StockFrozenError } from './stock-frozen.error.ts';
import { StockDto } from '../v1/stock.dto.ts';

/** The stock service of the bike shop: what its server serves and its clients call. */
@HttpApi('/stock')
export class StockApi {
  /** The stock of a bike. */
  @Get('/:bikeId')
  @Input(BikeIdDto)
  @Output(StockDto)
  @Throws(BikeNotFoundError, StockFrozenError)
  one(input: BikeIdDto): Promise<StockDto> {
    return contract(input);
  }

  /** Holds bikes back for an order. */
  @Post('/reservations')
  @Input(ReserveDto)
  @Output(ReservationDto)
  @Throws(BikeNotFoundError, OutOfStockError, BikeRecalledError)
  reserve(input: ReserveDto): Promise<ReservationDto> {
    return contract(input);
  }

  /** The stock, a page at a time. */
  @Get()
  @Input(StockQueryDto)
  @Output(HttpList.type(StockDto))
  list(input: StockQueryDto): Promise<HttpList<StockDto>> {
    return contract(input);
  }
}
