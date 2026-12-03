import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { isAxiosError } from 'axios';
import { DeskReserveDto } from './desk-reserve.dto.ts';
import type { DeskBranchStock, DeskReservation, DeskStock } from './desk.interface.ts';
import { StockClient } from './stock.client.ts';
import type { OutOfStockBody } from './stock.types.ts';

/** The sales desk of the bike shop: a service of its own that asks the stock service. */
@Controller('desk')
export class DeskController {
  constructor(private readonly stock: StockClient) {}

  /** How many of a bike are left; an error of the stock service passes through. */
  @Get('bikes/:bikeId')
  async bike(@Param('bikeId') bikeId: string): Promise<DeskStock> {
    const stock = await this.stock.one(bikeId);
    return { bikeId: stock.bikeId, quantity: stock.quantity };
  }

  /** Holds bikes back; an unknown bike and a sold-out one are answers, not errors. */
  @Post('reservations')
  async reserve(@Body() body: DeskReserveDto): Promise<DeskReservation> {
    try {
      const reservation = await this.stock.reserve({
        bikeId: body.bikeId,
        quantity: body.quantity,
      });
      return { result: 'reserved', reservationId: reservation.reservationId };
    } catch (e) {
      if (isAxiosError(e) && e.response?.status === 404) {
        return { result: 'unknown-bike' };
      }
      if (isAxiosError<OutOfStockBody>(e) && e.response?.status === 409) {
        return { result: 'sold-out', available: e.response.data.available };
      }
      throw e;
    }
  }

  /** The first two bikes of a branch. */
  @Get('branches/:branch')
  async branch(@Param('branch') branch: string): Promise<DeskBranchStock> {
    const page = await this.stock.list({ branch, limit: 2, offset: 0 });
    return { total: page.pagination.total, bikeIds: page.items.map((i) => i.bikeId) };
  }
}
