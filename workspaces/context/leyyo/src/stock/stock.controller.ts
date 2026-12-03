import { Inject } from '@leyyo/core';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import type { Reservation } from './reservation.dto.ts';
import type { ReserveDto } from './reserve.dto.ts';
import { StockHttpApi } from './stock-http.api.ts';
import { StockService } from './stock.service.ts';

/** Serves the HTTP contract of the stock service. */
@Controller()
@Public()
export class StockController extends StockHttpApi {
  @Inject(StockService)
  private accessor _stock!: StockService;

  /** Holds bikes back for an order. */
  override reserve(input: ReserveDto): Promise<Reservation> {
    return this._stock.reserve(input);
  }
}
