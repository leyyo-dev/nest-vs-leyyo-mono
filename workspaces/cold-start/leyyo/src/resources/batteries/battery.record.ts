/** A battery as the shop keeps it. */
export interface BatteryRecord {
  readonly id: string;
  readonly name: string;
  readonly price: number;
  readonly stock: number;
}
