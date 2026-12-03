/** `POST /orders` and `POST /orders/probe`: the article and how many of it. */
export interface PlaceOrder {
  sku: string;
  quantity: number;
}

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
 * The body of the 409 of a reservation, written again on this side: the SDK names the status in
 * a comment of the function and exports no type for its body.
 */
export interface OutOfStockBody {
  message: string;
  sku: string;
  available: number;
}

/**
 * What the `catch` of this service held after a reservation: the class of the value, whether it
 * is the `OutOfStockException` of a NestJS service (the SDK has no error classes of the
 * inventory), and what can be read from it.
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
