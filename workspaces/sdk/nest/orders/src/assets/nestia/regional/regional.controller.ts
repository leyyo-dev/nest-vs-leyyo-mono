import { TypedBody, TypedParam, TypedRoute } from '@nestia/core';
import { Controller } from '@nestjs/common';
import api from '@leyyo/nest-vs-leyyo-sdk-nest-inventory-sdk/nestia';

type Stock = api.functional.inventory.one.Output;
type ReserveBody = api.functional.inventory.reservations.reserve.Body;
type Reservation = api.functional.inventory.reservations.reserve.Output;

/** A regional inventory: it serves the same routes and asks the central inventory, catching nothing. */
@Controller('inventory')
export class RegionalController {
  private readonly connection: api.IConnection = {
    host: process.env['UPSTREAM_BASE_URL'] ?? 'http://127.0.0.1:7262',
  };

  /** How many of an article are left, as the central inventory says. */
  @TypedRoute.Get(':sku')
  one(@TypedParam('sku') sku: string): Promise<Stock> {
    return api.functional.inventory.one(this.connection, sku);
  }

  /** Holds articles back at the central inventory. */
  @TypedRoute.Post('reservations')
  reserve(@TypedBody() body: ReserveBody): Promise<Reservation> {
    return api.functional.inventory.reservations.reserve(this.connection, {
      sku: body.sku,
      quantity: body.quantity,
    });
  }
}
