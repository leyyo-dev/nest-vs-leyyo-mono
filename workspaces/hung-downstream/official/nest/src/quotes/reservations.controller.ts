import { Body, Controller, Post } from '@nestjs/common';
import { Retry, Signal, Timeout } from '@nestjs/resilience';
import { WarehouseClient } from '../warehouse/warehouse.client.ts';
import { warehouseOptions } from '../warehouse/warehouse.options.ts';
import type { Quote } from './quote.ts';
import { ReservationBodyDto } from './reservation-body.dto.ts';

/** Reservations: a `POST` to the warehouse, which must not arrive twice. */
@Controller('reservations')
export class ReservationsController {
  constructor(private readonly warehouse: WarehouseClient) {}

  /** Through the retry preset, run as a policy inside the client. */
  @Post('retry')
  async retry(@Body() body: ReservationBodyDto): Promise<Quote> {
    const { available } = await this.warehouse.reserveRetried(body.sku);
    return { sku: body.sku, available };
  }

  /** The same retry and time limit as decorators on the handler. */
  @Post('entry')
  @Retry(3)
  @Timeout(warehouseOptions.timeoutMs)
  async entry(@Body() body: ReservationBodyDto, @Signal() signal: AbortSignal): Promise<Quote> {
    const { available } = await this.warehouse.reserve(body.sku, signal);
    return { sku: body.sku, available };
  }
}
