import { IsInt, IsNotEmpty, IsString } from 'class-validator';

/** The fields of a new helmet. */
export class CreateHelmetDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsInt()
  price: number;

  @IsInt()
  stock: number;
}
