/** A bike of the shop: how many are left, its price in euro and the day more of it arrive. */
export interface StockLine {
  readonly available: number;
  readonly price: number;
  readonly restockOn: Date;
}

/** The bikes the shop sells, by SKU. */
export const STOCK: Readonly<Record<string, StockLine>> = {
  'city-e': { available: 1, price: 1249.5, restockOn: new Date('2027-03-05T00:00:00Z') },
  'trail-x': { available: 5, price: 2890, restockOn: new Date('2027-03-05T00:00:00Z') },
};
