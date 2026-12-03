// The library after `available` of the stock answer became `inStock`; what did not change comes from v1.
export { OutOfStockException } from '../v1/out-of-stock.exception.ts';
export { ReserveDto } from '../v1/reserve.dto.ts';
export { SkuNotFoundException } from '../v1/sku-not-found.exception.ts';
export { InventoryClientModule, type InventoryClientOptions } from './inventory-client.module.ts';
export { InventoryClient } from './inventory.client.ts';
export type { OutOfStockBody, Reservation, ReserveBody, Stock } from './stock.interface.ts';
