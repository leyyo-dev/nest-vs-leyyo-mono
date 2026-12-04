import { IsInt, IsNotEmpty, IsString } from 'class-validator';

/** The fields of a new charger. */
export class CreateChargerDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsInt()
  price: number;

  @IsInt()
  stock: number;
}
