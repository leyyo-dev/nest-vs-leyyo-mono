import { IsInt, IsNotEmpty, IsString } from 'class-validator';

/** The fields of a new trailer. */
export class CreateTrailerDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsInt()
  price: number;

  @IsInt()
  stock: number;
}
