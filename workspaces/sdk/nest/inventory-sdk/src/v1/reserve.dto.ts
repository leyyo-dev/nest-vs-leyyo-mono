import { IsInt, IsString } from 'class-validator';
import type { ReserveBody } from './stock.interface.ts';

/** Articles to hold back for an order, as the service checks them. */
export class ReserveDto implements ReserveBody {
  @IsString()
  sku: string;

  @IsInt()
  quantity: number;
}
