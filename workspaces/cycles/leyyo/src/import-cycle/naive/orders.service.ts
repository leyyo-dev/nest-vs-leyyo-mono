import { Injectable, NotFoundError } from '@leyyo/core';
import { ORDER_ROWS } from '../../shop/order-data.ts';
import { MIN_CHARGE_CENTS } from './payments.service.ts';

/** The orders of the web shop; an order below the smallest charge of the payments is free. */
@Injectable()
export class OrdersService {
  /** The total of an order; `NotFoundError` when there is none. */
  totalOf(orderId: string): number {
    const order = ORDER_ROWS.find((r) => r.id === orderId);
    if (order === undefined) {
      throw new NotFoundError({ entity: 'order', id: orderId });
    }
    return order.totalCents < MIN_CHARGE_CENTS ? 0 : order.totalCents;
  }
}
