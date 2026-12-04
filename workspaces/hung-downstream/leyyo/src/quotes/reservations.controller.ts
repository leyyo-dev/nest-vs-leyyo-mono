import { Inject, Input, Output } from '@leyyo/core';
import { Post } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { WarehouseClient, type Stock } from '../warehouse/warehouse.client.ts';
import { QuoteDto, type Quote } from './quote.dto.ts';
import { ReservationBodyDto } from './reservation-body.dto.ts';

/** Reservations: a `POST` to the warehouse, which must not arrive twice. */
@Controller({ path: '/reservations' })
@Public()
export class ReservationsController {
  @Inject(WarehouseClient)
  private accessor _warehouse!: WarehouseClient;

  /** Through the client with retries: its retry covers the methods that are safe to repeat. */
  @Post('/retry')
  @Input(ReservationBodyDto)
  @Output(QuoteDto)
  async retry(input: ReservationBodyDto): Promise<Quote> {
    const { body } = await this._warehouse.retried.post<Stock>('/reservations', {
      sku: input.sku,
    });
    return { sku: input.sku, available: body.available };
  }

  /** The developer asks for a retry of this `POST` without naming the method. */
  @Post('/retry-unsafe')
  @Input(ReservationBodyDto)
  @Output(QuoteDto)
  async retryUnsafe(input: ReservationBodyDto): Promise<Quote> {
    const { body } = await this._warehouse.retried.post<Stock>(
      '/reservations',
      { sku: input.sku },
      { retry: { times: 2 } },
    );
    return { sku: input.sku, available: body.available };
  }
}
