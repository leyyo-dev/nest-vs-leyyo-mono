/** How many of an article are left. */
export interface Stock {
  sku: string;
  available: number;
}

/** Articles to hold back for an order. */
export interface ReserveBody {
  sku: string;
  quantity: number;
}

/** Articles held back. */
export interface Reservation {
  reservationId: string;
  sku: string;
  quantity: number;
}

/** The body of the 404 of an article the shop does not sell. */
export interface NotFoundBody {
  statusCode: number;
  error: string;
  message: string;
}

/** The body of the 409 of a reservation. */
export interface OutOfStockBody {
  statusCode: number;
  error: string;
  message: string;
  sku: string;
  available: number;
}

/** The body of the 410 of a retired article. */
export interface SkuRetiredBody {
  statusCode: number;
  error: string;
  message: string;
  sku: string;
  replacedBy: string;
}
