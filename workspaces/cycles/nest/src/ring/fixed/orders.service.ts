import { forwardRef, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { ORDER_ROWS, type OrderRow, type Receipt } from '../../shop/order-data.ts';
import type { WrapperType } from '../../shop/wrapper-type.ts';
import { PaymentsService } from './payments.service.ts';

/** The orders of the web shop; a receipt asks the payments whether the order is paid. */
@Injectable()
export class OrdersService {
  constructor(
    @Inject(forwardRef(() => PaymentsService))
    private readonly payments: WrapperType<PaymentsService>,
  ) {}

  /** An order; 404 when there is none. */
  getOrder(orderId: string): OrderRow {
    const order = ORDER_ROWS.find((r) => r.id === orderId);
    if (order === undefined) {
      throw new NotFoundException(`Order ${orderId} not found`);
    }
    return order;
  }

  /** The receipt of an order. */
  receiptOf(orderId: string): Receipt {
    return {
      id: orderId,
      totalCents: this.getOrder(orderId).totalCents,
      isPaid: this.payments.isPaid(orderId),
    };
  }
}
