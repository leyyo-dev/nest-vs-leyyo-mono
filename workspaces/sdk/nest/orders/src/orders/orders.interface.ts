/** How an order ended: `placed` with its reservation, or `sold-out` with what is left. */
export interface OrderResult {
  result: 'placed' | 'sold-out';
  reservationId?: string;
  sku?: string;
  available?: number;
}

/** What the shop tells a customer about an article. */
export interface Availability {
  sku: string;
  available: number;
}

/**
 * What the `catch` of this service held after a reservation: the class of the value, whether it
 * is the `OutOfStockException` of the shared library, and what can be read from it.
 */
export interface Finding {
  caught: string;
  isOutOfStock: boolean;
  name?: string;
  status?: number;
  sku?: string;
  available?: number;
  message?: string;
}
