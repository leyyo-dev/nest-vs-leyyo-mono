/** How many of a bike a branch has. */
export interface Stock {
  bikeId: string;
  branch: string;
  available: number;
}

/** Bikes to hold back for an order. */
export interface ReserveBody {
  bikeId: string;
  quantity: number;
  branch?: string;
}

/** Bikes held back. */
export interface Reservation {
  reservationId: string;
  bikeId: string;
  quantity: number;
}

/** The list of the stock: a page of it, of one branch or of all. */
export interface StockQuery {
  branch?: string;
  limit?: number;
  offset?: number;
}

/** A page of the stock list. */
export interface StockPage {
  items: Stock[];
  pagination: { limit: number; offset: number; total: number };
}

/** The body of the 409 of a reservation. */
export interface OutOfStockBody {
  statusCode: number;
  message: string;
  available: number;
}
