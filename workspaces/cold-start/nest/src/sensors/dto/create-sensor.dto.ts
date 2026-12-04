import { IsInt, IsNotEmpty, IsString } from 'class-validator';

/** The fields of a new sensor. */
export class CreateSensorDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsInt()
  price: number;

  @IsInt()
  stock: number;
}
