import { Input, Output } from '@leyyo/core';
import { contract, HttpApi, Post, Throws } from '@leyyo/common-http';
import { ReservationDto, type Reservation } from './reservation.dto.ts';
import { ReserveDto } from './reserve.dto.ts';
import { SkuNotFoundError } from './sku-not-found.error.ts';

/** The stock service over HTTP: what its server serves and the orders service calls. */
@HttpApi('/stock')
export class StockHttpApi {
  /** Holds bikes back for an order. */
  @Post('/reservations')
  @Input(ReserveDto)
  @Output(ReservationDto)
  @Throws(SkuNotFoundError)
  reserve(input: Reservation): Promise<Reservation> {
    return contract(input);
  }
}
