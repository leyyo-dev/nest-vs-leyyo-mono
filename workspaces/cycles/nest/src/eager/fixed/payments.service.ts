import { forwardRef, Inject, Injectable } from '@nestjs/common';
import { PAID_CENTS } from '../../shop/order-data.ts';
import { ORDERS_API, type OrdersApi, type PaymentsApi } from './shop-api.ts';

/** The payments of the web shop; whether an order is paid depends on the order's total. */
@Injectable()
export class PaymentsService implements PaymentsApi {
  constructor(
    @Inject(forwardRef(() => ORDERS_API))
    private readonly orders: OrdersApi,
  ) {}

  /** Whether everything of an order is paid. */
  isPaid(orderId: string): boolean {
    return (PAID_CENTS[orderId] ?? 0) >= this.orders.totalOf(orderId);
  }
}
