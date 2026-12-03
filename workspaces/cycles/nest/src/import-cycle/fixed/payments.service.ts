import { forwardRef, Inject, Injectable } from '@nestjs/common';
import { PAID_CENTS } from '../../shop/order-data.ts';
import type { WrapperType } from '../../shop/wrapper-type.ts';
import { OrdersService } from './orders.service.ts';

/** The smallest amount the payment provider charges, in cents. */
export const MIN_CHARGE_CENTS = 50;

/** The payments of the web shop; whether an order is paid depends on the order's total. */
@Injectable()
export class PaymentsService {
  constructor(
    @Inject(forwardRef(() => OrdersService))
    private readonly orders: WrapperType<OrdersService>,
  ) {}

  /** Whether everything of an order is paid. */
  isPaid(orderId: string): boolean {
    return (PAID_CENTS[orderId] ?? 0) >= this.orders.totalOf(orderId);
  }
}
