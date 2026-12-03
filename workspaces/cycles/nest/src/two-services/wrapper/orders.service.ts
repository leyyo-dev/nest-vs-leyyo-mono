import { forwardRef, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { ORDER_ROWS, type Receipt } from '../../shop/order-data.ts';
import type { WrapperType } from '../../shop/wrapper-type.ts';
import { PaymentsService } from './payments.service.ts';

/** The orders of the web shop; a receipt asks the payments whether the order is paid. */
@Injectable()
export class OrdersService {
  constructor(
    @Inject(forwardRef(() => PaymentsService))
    private readonly payments: WrapperType<PaymentsService>,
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
