/** `POST /desk/reservations`. */
export interface DeskReserve {
  bikeId: string;
  quantity: number;
}

/** What the desk tells a customer about a bike. */
export interface DeskStock {
  bikeId: string;
  quantity: number;
}

/** How a reservation at the desk ended: `reserved`, `unknown-bike` or `sold-out`. */
export interface DeskReservation {
  result: string;
  reservationId?: string;
  available?: number;
}

/** The first two bikes of a branch and how many it has in all. */
export interface DeskBranchStock {
  total: number;
  bikeIds: string[];
}
