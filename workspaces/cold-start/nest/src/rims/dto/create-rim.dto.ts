import { IsInt, IsNotEmpty, IsString } from 'class-validator';

/** The fields of a new rim. */
export class CreateRimDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsInt()
  price: number;

  @IsInt()
  stock: number;
}
