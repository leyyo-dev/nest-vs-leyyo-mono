/* eslint-disable @typescript-eslint/no-unsafe-class-instance-assignment -- the DTO classes of a Leyyo contract are data: its READMEs pass and return plain objects, which the framework casts */
import { Inject } from '@leyyo/core';
import { HttpList } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import type { BikeIdDto } from '../../contract/v1/bike-id.dto.ts';
import type { ReservationDto } from '../../contract/v1/reservation.dto.ts';
import type { ReserveDto } from '../../contract/v1/reserve.dto.ts';
import type { StockQueryDto } from '../../contract/v1/stock-query.dto.ts';
import type { StockDto } from '../../contract/v1/stock.dto.ts';
import { BikeRecalledError } from '../../contract/new-error/bike-recalled.error.ts';
import { StockFrozenError } from '../../contract/new-error/stock-frozen.error.ts';
import { StockApi } from '../../contract/new-error/stock.api.ts';
import { StockBook } from '../../shop/stock-book.service.ts';

/** Serves the contract after two routes got a new error each: a 423 and a second 409. */
@Controller()
@Public()
export class StockController extends StockApi {
  @Inject(StockBook)
  private accessor _book!: StockBook;

  /** The stock of a bike; the south branch is counting its stock. */
  override one(input: BikeIdDto): Promise<StockDto> {
    const row = this._book.one(input.bikeId);
    if (row.branch === 'south') {
      throw new StockFrozenError({ branch: row.branch });
    }
    return Promise.resolve(row);
  }

  /** Holds bikes back for an order; `road-pro` is recalled. */
  override reserve(input: ReserveDto): Promise<ReservationDto> {
    if (input.bikeId === 'road-pro') {
      throw new BikeRecalledError({ bikeId: input.bikeId });
    }
    const reservationId = this._book.reserve(input.bikeId, input.quantity);
    return Promise.resolve({ reservationId, bikeId: input.bikeId, quantity: input.quantity });
  }

  /** The stock, a page at a time. */
  override list(input: StockQueryDto): Promise<HttpList<StockDto>> {
    const rows = this._book.list(input.branch);
    const items = rows.slice(input.offset, input.offset + input.limit);
    return Promise.resolve(
      HttpList.of(items, { limit: input.limit, offset: input.offset, total: rows.length }),
    );
  }
}
