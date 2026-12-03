import { NotFoundException } from '@nestjs/common';
import { ORDER_ROWS, type Receipt } from '../../shop/order-data.ts';
import type { PaymentGateway } from './payment-gateway.ts';

/** The ledger of the orders, opened once at the start; a receipt asks the payment gateway. */
export class OrderLedger {
  constructor(private readonly gateway: PaymentGateway) {}

  /** Opens the ledger, as a client of a database would connect. */
  static async open(gateway: PaymentGateway): Promise<OrderLedger> {
    await Promise.resolve();
    return new OrderLedger(gateway);
  }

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
      isPaid: this.gateway.isPaid(orderId),
    };
  }
}
