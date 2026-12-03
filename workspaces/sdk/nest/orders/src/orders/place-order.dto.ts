import { IsInt, IsString } from 'class-validator';

/** `POST /orders` and `POST /orders/probe`: the article and how many of it. */
export class PlaceOrderDto {
  @IsString()
  sku: string;

  @IsInt()
  quantity: number;
}
