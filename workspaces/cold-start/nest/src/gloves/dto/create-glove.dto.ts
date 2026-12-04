import { IsInt, IsNotEmpty, IsString } from 'class-validator';

/** The fields of a new glove. */
export class CreateGloveDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsInt()
  price: number;

  @IsInt()
  stock: number;
}
