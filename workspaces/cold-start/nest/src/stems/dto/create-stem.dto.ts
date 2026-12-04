import { IsInt, IsNotEmpty, IsString } from 'class-validator';

/** The fields of a new stem. */
export class CreateStemDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsInt()
  price: number;

  @IsInt()
  stock: number;
}
