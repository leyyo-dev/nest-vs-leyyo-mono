/** A set of bikes sold together. */
interface BikeSet {
  name: string;
  bikes: BikeWithSet[];
}

/** A bike with the set it is sold in. */
export interface BikeWithSet {
  id: string;
  name: string;
  set: BikeSet;
}
