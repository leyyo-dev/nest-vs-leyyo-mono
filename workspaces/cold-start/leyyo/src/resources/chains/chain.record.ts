/** A chain as the shop keeps it. */
export interface ChainRecord {
  readonly id: string;
  readonly name: string;
  readonly price: number;
  readonly stock: number;
}
