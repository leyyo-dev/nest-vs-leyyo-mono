import { PAID_CENTS } from '../../shop/order-data.ts';
import type { OrderLedger } from './order-ledger.ts';

/** The gateway to the payment provider, connected once at the start; it asks the ledger for totals. */
export class PaymentGateway {
  constructor(private readonly _ledger: () => OrderLedger) {}

  /** Connects to the provider; the ledger is read when it is used, after both exist. */
  static async connect(ledger: () => OrderLedger): Promise<PaymentGateway> {
    await Promise.resolve();
    return new PaymentGateway(ledger);
  }

  /** Whether everything of an order is paid. */
  isPaid(orderId: string): boolean {
    return (PAID_CENTS[orderId] ?? 0) >= this._ledger().totalOf(orderId);
  }
}
