import { forwardRef, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { ORDER_ROWS, type Receipt } from '../../shop/order-data.ts';
import { PAYMENTS_API, type OrdersApi, type PaymentsApi } from './shop-api.ts';

/** The orders of the web shop; a receipt asks the payments whether the order is paid. */
@Injectable()
export class OrdersService implements OrdersApi {
  constructor(
    @Inject(forwardRef(() => PAYMENTS_API))
    private readonly payments: PaymentsApi,
  ) {}

  /** The total of an order; 404 when there is none. */
  totalOf(orderId: string): number {
    const order = ORDER_ROWS.find((r) => r.id === orderId);
    if (order === undefined) {
      throw new NotFoundException(`Order ${orderId} not found`);
    }
    return order.totalCents;
  }

  /** The receipt of an order. */
  receiptOf(orderId: string): Receipt {
    return {
      id: orderId,
      totalCents: this.totalOf(orderId),
      isPaid: this.payments.isPaid(orderId),
    };
  }
}
