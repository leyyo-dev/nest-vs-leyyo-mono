/** `POST /listings/interface`: the listing written as an interface, as the Leyyo side writes it. */
export interface CreateBike {
  email: string;
  name: string;
  gears: number;
  priceCents: number;
  isElectric?: boolean;
}

/** A listing as the shop answers it. */
export interface BikeListing {
  id: string;
  name: string;
  gears: number;
  priceCents: number;
  isElectric: boolean;
}
