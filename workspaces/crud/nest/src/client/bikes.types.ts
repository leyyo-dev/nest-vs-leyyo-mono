/** A bike, as the bike service answers it. */
export interface Bike {
  id: string;
  model: string;
  price: number;
}

/** The body of `POST /bikes`. */
export interface CreateBike {
  model: string;
  price: number;
}

/** The body of `PATCH /bikes/:id`. */
export type UpdateBike = Partial<CreateBike>;
