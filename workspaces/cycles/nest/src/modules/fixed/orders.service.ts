import { Injectable, NotFoundException } from '@nestjs/common';
import { ORDER_ROWS } from '../../shop/order-data.ts';

/** The orders of the web shop. */
@Injectable()
export class OrdersService {
  /** The total of an order; 404 when there is none. */
  totalOf(orderId: string): number {
    const order = ORDER_ROWS.find((r) => r.id === orderId);
    if (order === undefined) {
      throw new NotFoundException(`Order ${orderId} not found`);
    }
    return order.totalCents;
  }
}
