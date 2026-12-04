import { IsInt, IsNotEmpty, IsString } from 'class-validator';

/** The fields of a new pump. */
export class CreatePumpDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsInt()
  price: number;

  @IsInt()
  stock: number;
}
