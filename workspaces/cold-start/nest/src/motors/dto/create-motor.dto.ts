import { IsInt, IsNotEmpty, IsString } from 'class-validator';

/** The fields of a new motor. */
export class CreateMotorDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsInt()
  price: number;

  @IsInt()
  stock: number;
}
