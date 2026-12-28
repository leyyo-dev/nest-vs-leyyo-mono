import { Fqn, inject, Injectable } from '@leyyo/core';
import { FQN } from '../../leyyo/namespace.ts';
import { PAID_CENTS } from '../../shop/order-data.ts';
import { OrdersService } from './orders.service.ts';

/** The payments of the web shop; whether an order is paid depends on the order's total. */
@Fqn(FQN)
@Injectable()
export class PaymentsService {
  private readonly _orders = inject(OrdersService);

  /** Whether everything of an order is paid. */
  isPaid(orderId: string): boolean {
    return (PAID_CENTS[orderId] ?? 0) >= this._orders.totalOf(orderId);
  }
}
