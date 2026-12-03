import { IsInt, IsString } from 'class-validator';

/** `POST /later/discounts`: a new price for every bike of a model. */
export class DiscountDto {
  @IsString()
  model: string;

  @IsInt()
  price: number;
}
