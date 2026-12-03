import { Inject, Injectable, NotFoundError } from '@leyyo/core';
import { ORDER_ROWS, type OrderRow, type Receipt } from '../../shop/order-data.ts';
import { PaymentsService } from './payments.service.ts';

/** The orders of the web shop; a receipt asks the payments whether the order is paid. */
@Injectable()
export class OrdersService {
  @Inject(PaymentsService)
  private accessor _payments!: PaymentsService;

  /** An order; `NotFoundError` when there is none. */
  getOrder(orderId: string): OrderRow {
    const order = ORDER_ROWS.find((r) => r.id === orderId);
    if (order === undefined) {
      throw new NotFoundError({ entity: 'order', id: orderId });
    }
    return order;
  }

  /** The receipt of an order. */
  receiptOf(orderId: string): Receipt {
    return {
      id: orderId,
      totalCents: this.getOrder(orderId).totalCents,
      isPaid: this._payments.isPaid(orderId),
    };
  }
}
