import { IsInt, IsNotEmpty, IsString } from 'class-validator';

/** The fields of a new pannier. */
export class CreatePannierDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsInt()
  price: number;

  @IsInt()
  stock: number;
}
