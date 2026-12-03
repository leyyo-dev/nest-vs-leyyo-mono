/* eslint-disable @typescript-eslint/no-unsafe-class-instance-assignment -- the DTO classes of a Leyyo contract are data: its READMEs pass and return plain objects, which the framework casts */
import { Inject } from '@leyyo/core';
import { HttpList } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import type { BikeIdDto } from '../../contract/v1/bike-id.dto.ts';
import type { ReservationDto } from '../../contract/v1/reservation.dto.ts';
import type { ReserveDto } from '../../contract/v1/reserve.dto.ts';
import type { StockQueryDto } from '../../contract/v1/stock-query.dto.ts';
import { StockApi } from '../../contract/renamed/stock.api.ts';
import type { StockDto } from '../../contract/renamed/stock.dto.ts';
import { StockBook, type StockRow } from '../../shop/stock-book.service.ts';

const toDto = (row: StockRow): StockDto => ({
  bikeId: row.bikeId,
  branch: row.branch,
  available: row.quantity,
});

/** Serves the contract after `quantity` of the stock was renamed to `available`. */
@Controller()
@Public()
export class StockController extends StockApi {
  @Inject(StockBook)
  private accessor _book!: StockBook;

  /** The stock of a bike. */
  override one(input: BikeIdDto): Promise<StockDto> {
    return Promise.resolve(toDto(this._book.one(input.bikeId)));
  }

  /** Holds bikes back for an order. */
  override reserve(input: ReserveDto): Promise<ReservationDto> {
    const reservationId = this._book.reserve(input.bikeId, input.quantity);
    return Promise.resolve({ reservationId, bikeId: input.bikeId, quantity: input.quantity });
  }

  /** The stock, a page at a time. */
  override list(input: StockQueryDto): Promise<HttpList<StockDto>> {
    const rows = this._book.list(input.branch);
    const items = rows.slice(input.offset, input.offset + input.limit).map(toDto);
    return Promise.resolve(
      HttpList.of(items, { limit: input.limit, offset: input.offset, total: rows.length }),
    );
  }
}
