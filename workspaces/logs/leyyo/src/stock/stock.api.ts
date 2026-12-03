import { Input, Output } from '@leyyo/core';
import { contract, HttpApi, Post, Throws } from '@leyyo/common-http';
import { OutOfStockError } from './out-of-stock.error.ts';
import { ReservationDto, ReserveDto, type Reservation, type Reserve } from './reserve.dto.ts';

/** The contract of the stock service: what its server serves and the orders service calls. */
@HttpApi('/stock')
export class StockApi {
  /** Holds bikes back for an order. */
  @Post('/reservations')
  @Input(ReserveDto)
  @Output(ReservationDto)
  @Throws(OutOfStockError)
  reserve(input: Reserve): Promise<Reservation> {
    return contract(input);
  }
}
