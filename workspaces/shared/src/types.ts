/** A bike of the web shop, as the store keeps it. */
export interface BikeRecord {
  readonly id: string;
  /** The id of its model in the Velo dictionary (`@leyyo/test-velo`). */
  readonly model: string;
  readonly name: string;
  readonly category: string;
  readonly isElectric: boolean;
  readonly inStock: boolean;
  readonly priceCents: number;
}

/** A customer of the web shop, as the store keeps it: with the hash of the password. */
export interface CustomerRecord {
  readonly id: string;
  givenName: string;
  familyName: string;
  email: string;
  nickname: string | undefined;
  passwordHash: string;
  isAdmin: boolean;
}

/** A branch with the bikes on its floor; each bike points back to the branch, like ORM relations. */
export interface BranchRecord {
  readonly id: string;
  readonly city: string;
  readonly bikes: BranchBikeRecord[];
}

/** A bike on the floor of a branch. */
interface BranchBikeRecord extends BikeRecord {
  readonly branch: BranchRecord;
}

/** A line of an order. */
export interface OrderLineRecord {
  readonly bikeId: string;
  readonly quantity: number;
}

/** A placed order. */
export interface OrderRecord {
  readonly id: string;
  readonly customerId: string;
  readonly lines: OrderLineRecord[];
  readonly totalCents: number;
}

/** A review of a bike. */
export interface ReviewRecord {
  readonly id: string;
  readonly bikeId: string;
  readonly rating: number;
  readonly text: string;
  readonly isVerified: boolean;
}
