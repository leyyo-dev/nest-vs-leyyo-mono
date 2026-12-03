/** How many of an article are left. */
export interface Stock {
  sku: string;
  available: number;
}

/** Articles to hold back for an order, as a caller writes them. */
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

/** The body of the 409 of a reservation. */
export interface OutOfStockBody {
  statusCode: number;
  error: string;
  message: string;
  sku: string;
  available: number;
}
