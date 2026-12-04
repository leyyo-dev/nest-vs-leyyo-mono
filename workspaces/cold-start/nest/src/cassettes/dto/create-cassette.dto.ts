import { IsInt, IsNotEmpty, IsString } from 'class-validator';

/** The fields of a new cassette. */
export class CreateCassetteDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsInt()
  price: number;

  @IsInt()
  stock: number;
}
