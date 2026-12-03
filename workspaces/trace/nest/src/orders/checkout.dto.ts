import { IsEmail, IsInt, IsString } from 'class-validator';

/** The body of `POST /orders/:orderId/checkout*`: what a customer pays for. */
export class CheckoutDto {
  @IsString()
  sku: string;

  @IsInt()
  quantity: number;

  @IsEmail()
  email: string;
}

/** The answer of a checkout. */
export interface Placed {
  readonly orderId: string;
  readonly status: string;
}
