import { IsInt, IsNotEmpty, IsString } from 'class-validator';

/** The fields of a new shifter. */
export class CreateShifterDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsInt()
  price: number;

  @IsInt()
  stock: number;
}
