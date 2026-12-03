/** An order of the web shop as the repository keeps it. */
export interface Order {
  readonly id: string;
  readonly customerEmail: string;
  readonly bikeId: string;
  readonly status: 'placed' | 'confirmed';
  readonly confirmedAt?: string;
  readonly note?: string;
}
