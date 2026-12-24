import {
  Body,
  Controller,
  Headers,
  Logger,
  Post,
  UnprocessableEntityException,
} from '@nestjs/common';
import { ReserveDto } from './reserve.dto.ts';
import { ShelfStore } from './shelf.store.ts';
import { fieldLog } from '../shop/field-log.ts';

/** How many of every bike the shop has. */
const AVAILABLE = 5;

/** The reservations of the stock service. */
@Controller('stock')
export class StockController {
  private readonly logger = new Logger(StockController.name);

  constructor(private readonly shelf: ShelfStore) {}

  /** Holds bikes back; `bike-broken` is on the shelf of the repairs, whose server is down. */
  @Post('reservations')
  async reserve(
    @Body() input: ReserveDto,
    @Headers('correlation-id') correlationId?: string,
  ): Promise<{ reservationId: string }> {
    fieldLog.write(this.logger, 'holding bikes back', { correlationId, reserve: input });
    if (input.sku === 'bike-broken') {
      await this.shelf.lookUp(input.sku);
    }
    if (input.quantity > AVAILABLE) {
      throw new UnprocessableEntityException({
        statusCode: 422,
        error: 'OutOfStock',
        message: `Only ${String(AVAILABLE)} of ${input.sku} left`,
        sku: input.sku,
        available: AVAILABLE,
      });
    }
    return { reservationId: `r-${input.sku}` };
  }
}
