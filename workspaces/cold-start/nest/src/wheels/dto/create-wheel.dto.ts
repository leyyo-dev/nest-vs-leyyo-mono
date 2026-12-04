import { IsInt, IsNotEmpty, IsString } from 'class-validator';

/** The fields of a new wheel. */
export class CreateWheelDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsInt()
  price: number;

  @IsInt()
  stock: number;
}
