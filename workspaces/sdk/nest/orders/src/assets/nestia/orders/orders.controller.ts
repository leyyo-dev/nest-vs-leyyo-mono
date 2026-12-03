import { TypedBody, TypedParam, TypedRoute } from '@nestia/core';
import { ConflictException, Controller } from '@nestjs/common';
import api from '@leyyo/nest-vs-leyyo-sdk-nest-inventory-sdk/nestia';
import type {
  Availability,
  Finding,
  OrderResult,
  OutOfStockBody,
  PlaceOrder,
} from './orders.types';

/** The orders service of the bike shop: a service of its own that asks the inventory service. */
@Controller('orders')
export class OrdersController {
  /** Where the inventory service is, with the time limit of one call. */
  private get connection(): api.IConnection {
    return {
      host: process.env['INVENTORY_REMOTE_BASE_URL'] ?? 'http://127.0.0.1:7262',
      options: {
        signal: AbortSignal.timeout(Number(process.env['INVENTORY_REMOTE_TIMEOUT_MS'] ?? 3000)),
      },
    };
  }

  /** Places an order; a sold-out article is an answer, every other error passes through. */
  @TypedRoute.Post()
  async place(@TypedBody() body: PlaceOrder): Promise<OrderResult> {
    try {
      const reservation = await api.functional.inventory.reservations.reserve(this.connection, {
        sku: body.sku,
        quantity: body.quantity,
      });
      return { result: 'placed', reservationId: reservation.reservationId };
    } catch (e) {
      if (e instanceof api.HttpError && e.status === 409) {
        const answer = e.toJSON<OutOfStockBody>().message;
        return { result: 'sold-out', sku: answer.sku, available: answer.available };
      }
      throw e;
    }
  }

  /** How many of an article are left; it catches nothing. */
  @TypedRoute.Get('availability/:sku')
  async availability(@TypedParam('sku') sku: string): Promise<Availability> {
    const stock = await api.functional.inventory.one(this.connection, sku);
    return { sku: stock.sku, available: stock.available };
  }

  /** Tries a reservation and answers what its `catch` held, for the scenarios. */
  @TypedRoute.Post('probe')
  async probe(@TypedBody() body: PlaceOrder): Promise<Finding> {
    try {
      await api.functional.inventory.reservations.reserve(this.connection, {
        sku: body.sku,
        quantity: body.quantity,
      });
      return { caught: 'nothing', isOutOfStock: false };
    } catch (e) {
      return this.describe(e);
    }
  }

  /** What can be read from a caught value. */
  private describe(e: unknown): Finding {
    const caught = e instanceof Error ? e.constructor.name : typeof e;
    const isOutOfStock = e instanceof ConflictException;
    if (!(e instanceof api.HttpError)) {
      return {
        caught,
        isOutOfStock,
        ...(e instanceof Error ? { name: e.name, message: e.message } : {}),
      };
    }
    const body = this.bodyOf(e);
    return {
      caught,
      isOutOfStock,
      name: e.name,
      message: e.message,
      status: e.status,
      ...(typeof body.sku === 'string' ? { sku: body.sku } : {}),
      ...(typeof body.available === 'number' ? { available: body.available } : {}),
    };
  }

  /** The body of an error answer, when it is a JSON object. */
  private bodyOf(e: api.HttpError): Partial<OutOfStockBody> {
    try {
      const body: unknown = e.toJSON().message;
      return typeof body === 'object' && body !== null ? body : {};
    } catch {
      return {};
    }
  }
}
