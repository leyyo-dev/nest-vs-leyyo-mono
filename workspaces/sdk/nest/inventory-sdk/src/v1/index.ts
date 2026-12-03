// The shared library of the inventory service as its callers install it: the client, its module,
// the DTO, the answer types and the exceptions.
export { InventoryClientModule, type InventoryClientOptions } from './inventory-client.module.ts';
export { InventoryClient } from './inventory.client.ts';
export { OutOfStockException } from './out-of-stock.exception.ts';
export { ReserveDto } from './reserve.dto.ts';
export { SkuNotFoundException } from './sku-not-found.exception.ts';
export type { OutOfStockBody, Reservation, ReserveBody, Stock } from './stock.interface.ts';
