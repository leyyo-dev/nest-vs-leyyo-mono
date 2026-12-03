/** How many of a bike a branch has. */
export interface Stock {
  bikeId: string;
  branch: string;
  quantity: number;
}

/** Bikes held back. */
export interface Reservation {
  reservationId: string;
  bikeId: string;
  quantity: number;
}

/** A page of a list, cut by `limit` and `offset`. */
export interface Page<T> {
  items: T[];
  pagination: { limit: number; offset: number; total: number };
}
