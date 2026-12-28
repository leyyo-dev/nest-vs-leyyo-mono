import { Fqn, inject, Injectable, NotFoundError } from '@leyyo/core';
import { FQN } from '../../leyyo/namespace.ts';
import { ORDER_ROWS, type Receipt } from '../../shop/order-data.ts';
import { PaymentsService } from './payments.service.ts';

/** The orders of the web shop; a receipt asks the payments whether the order is paid. */
@Fqn(FQN)
@Injectable()
export class OrdersService {
  private readonly _payments = inject(PaymentsService);

  /** The total of an order; `NotFoundError` when there is none. */
  totalOf(orderId: string): number {
    const order = ORDER_ROWS.find((r) => r.id === orderId);
    if (order === undefined) {
      throw new NotFoundError({ entity: 'order', id: orderId });
    }
    return order.totalCents;
  }

  /** The receipt of an order. */
  receiptOf(orderId: string): Receipt {
    return {
      id: orderId,
      totalCents: this.totalOf(orderId),
      isPaid: this._payments.isPaid(orderId),
    };
  }
}
