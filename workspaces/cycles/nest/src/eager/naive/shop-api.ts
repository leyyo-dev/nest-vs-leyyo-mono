/** What the payments need of the orders. */
export interface OrdersApi {
  /** The total of an order. */
  totalOf(orderId: string): number;
}

/** What the orders need of the payments. */
export interface PaymentsApi {
  /** Whether everything of an order is paid. */
  isPaid(orderId: string): boolean;
}

/** The token of the orders. */
export const ORDERS_API = 'ORDERS_API';

/** The token of the payments. */
export const PAYMENTS_API = 'PAYMENTS_API';
