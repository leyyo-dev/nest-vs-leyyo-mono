import { IsInt, IsNotEmpty, IsString } from 'class-validator';

/** The fields of a new battery. */
export class CreateBatteryDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsInt()
  price: number;

  @IsInt()
  stock: number;
}
