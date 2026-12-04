/** A lock as the shop keeps it. */
export interface LockRecord {
  readonly id: string;
  readonly name: string;
  readonly price: number;
  readonly stock: number;
}
