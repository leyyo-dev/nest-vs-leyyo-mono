import { TypedBody, TypedParam, TypedRoute } from '@nestia/core';
import { Controller } from '@nestjs/common';
import api from '#stock-sdk';
import type { DeskBranchStock, DeskReservation, DeskReserve, DeskStock } from './desk.types';

/** The sales desk of the bike shop: a service of its own that asks the stock service. */
@Controller('desk')
export class DeskController {
  private readonly connection: api.IConnection = {
    host: process.env['STOCK_REMOTE_BASE_URL'] ?? 'http://127.0.0.1:7262',
  };

  /** How many of a bike are left; an error of the stock service passes through. */
  @TypedRoute.Get('bikes/:bikeId')
  async bike(@TypedParam('bikeId') bikeId: string): Promise<DeskStock> {
    const stock = await api.functional.stock.one(this.connection, bikeId);
    return { bikeId: stock.bikeId, quantity: stock.quantity };
  }

  /** Holds bikes back; an unknown bike and a sold-out one are answers, not errors. */
  @TypedRoute.Post('reservations')
  async reserve(@TypedBody() body: DeskReserve): Promise<DeskReservation> {
    try {
      const reservation = await api.functional.stock.reservations.reserve(this.connection, {
        bikeId: body.bikeId,
        quantity: body.quantity,
      });
      return { result: 'reserved', reservationId: reservation.reservationId };
    } catch (e) {
      if (e instanceof api.HttpError && e.status === 404) {
        return { result: 'unknown-bike' };
      }
      if (e instanceof api.HttpError && e.status === 409) {
        const body = e.toJSON<{ available: number }>().message;
        return { result: 'sold-out', available: body.available };
      }
      throw e;
    }
  }

  /** The first two bikes of a branch. */
  @TypedRoute.Get('branches/:branch')
  async branch(@TypedParam('branch') branch: string): Promise<DeskBranchStock> {
    const page = await api.functional.stock.list(this.connection, { branch, limit: 2, offset: 0 });
    return { total: page.pagination.total, bikeIds: page.items.map((i) => i.bikeId) };
  }
}
