import { Body, Controller, Post } from '@nestjs/common';
import { CommunityWarehouseClient } from '../warehouse/community-warehouse.client.ts';
import type { Quote } from './quote.ts';
import { ReservationBodyDto } from './reservation-body.dto.ts';

/** Reservations: a `POST` to the warehouse, which must not arrive twice. */
@Controller('reservations')
export class CommunityReservationsController {
  constructor(private readonly warehouse: CommunityWarehouseClient) {}

  /** Through axios-retry. */
  @Post('retry')
  async retry(@Body() body: ReservationBodyDto): Promise<Quote> {
    const { available } = await this.warehouse.reserveRetried(body.sku);
    return { sku: body.sku, available };
  }
}
