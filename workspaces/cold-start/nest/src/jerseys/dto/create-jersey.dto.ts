import { IsInt, IsNotEmpty, IsString } from 'class-validator';

/** The fields of a new jersey. */
export class CreateJerseyDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsInt()
  price: number;

  @IsInt()
  stock: number;
}
