import { IsInt, IsString } from 'class-validator';

/** An order as the customer places it; also what the stock service is asked to hold back. */
export class PlaceOrderDto {
  @IsString() sku: string;
  @IsInt() quantity: number;
}
