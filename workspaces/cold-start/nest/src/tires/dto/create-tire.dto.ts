import { IsInt, IsNotEmpty, IsString } from 'class-validator';

/** The fields of a new tire. */
export class CreateTireDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsInt()
  price: number;

  @IsInt()
  stock: number;
}
