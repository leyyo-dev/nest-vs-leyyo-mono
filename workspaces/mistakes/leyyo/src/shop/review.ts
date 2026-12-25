/**
 * What the handler of a new review returns. One declaration for the variant folders (conflict,
 * dto-field, many), so `leyyo gen` records the shape `velo.shop.Review` once.
 */
export interface Review {
  readonly bikeId: string;
  readonly comment: string;
}
