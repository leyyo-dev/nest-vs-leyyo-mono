import { Inject, Injectable, lazyRef } from '@leyyo/core';
import { PAID_CENTS } from '../../shop/order-data.ts';
import { OrdersService } from './orders.service.ts';

/** The payments of the web shop; whether an order is paid depends on the order's total. */
@Injectable()
export class PaymentsService {
  @Inject(lazyRef(() => OrdersService))
  private accessor _orders!: OrdersService;

  /** Whether everything of an order is paid. */
  isPaid(orderId: string): boolean {
    return (PAID_CENTS[orderId] ?? 0) >= this._orders.totalOf(orderId);
  }
}
