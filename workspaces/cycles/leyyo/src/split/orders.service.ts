import { Injectable, NotFoundError } from '@leyyo/core';
import { ORDER_ROWS } from '../shop/order-data.ts';

/** The orders of the web shop. */
@Injectable()
export class OrdersService {
  /** The total of an order; `NotFoundError` when there is none. */
  totalOf(orderId: string): number {
    const order = ORDER_ROWS.find((r) => r.id === orderId);
    if (order === undefined) {
      throw new NotFoundError({ entity: 'order', id: orderId });
    }
    return order.totalCents;
  }
}
