/** A basket as the shop keeps it. */
export interface BasketRecord {
  readonly id: string;
  readonly name: string;
  readonly price: number;
  readonly stock: number;
}
