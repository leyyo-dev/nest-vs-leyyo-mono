// The SDK after `available` of the stock answer became `inStock`; what did not change comes from v1.
import '../leyyo/guard.ts';

export { InventoryApi } from './inventory.api.ts';
export { OutOfStockError } from '../v1/out-of-stock.error.ts';
export { ReservationDto, type Reservation } from '../v1/reservation.dto.ts';
export { ReserveDto, type Reserve } from '../v1/reserve.dto.ts';
export { SkuNotFoundError } from '../v1/sku-not-found.error.ts';
export { SkuDto, type Sku } from '../v1/sku.dto.ts';
export { StockDto, type Stock } from './stock.dto.ts';
