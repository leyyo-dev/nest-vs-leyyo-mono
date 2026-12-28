// The SDK of the inventory service as its callers install it: the contract, its DTOs and its errors.
import '../leyyo/guard.ts';

export { InventoryApi } from './inventory.api.ts';
export { OutOfStockError } from './out-of-stock.error.ts';
export { ReservationDto, type Reservation } from './reservation.dto.ts';
export { ReserveDto, type Reserve } from './reserve.dto.ts';
export { SkuNotFoundError } from './sku-not-found.error.ts';
export { SkuDto, type Sku } from './sku.dto.ts';
export { StockDto, type Stock } from './stock.dto.ts';
