import { IsEmail, IsInt, IsString } from 'class-validator';

/** Bikes to hold back for an order. */
export class ReserveDto {
  @IsString()
  sku: string;
  @IsInt()
  quantity: number;
  @IsEmail()
  email: string;
}

/** The event of a placed order, as the orders service publishes it. */
export interface OrderPlaced {
  readonly orderId: string;
  readonly sku: string;
  readonly quantity: number;
  readonly email: string;
}
