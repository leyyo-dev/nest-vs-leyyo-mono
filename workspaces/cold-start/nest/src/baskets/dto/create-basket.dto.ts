import { IsInt, IsNotEmpty, IsString } from 'class-validator';

/** The fields of a new basket. */
export class CreateBasketDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsInt()
  price: number;

  @IsInt()
  stock: number;
}
