import { IsInt, IsNotEmpty, IsString } from 'class-validator';

/** The fields of a new bottle. */
export class CreateBottleDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsInt()
  price: number;

  @IsInt()
  stock: number;
}
