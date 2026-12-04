import { IsInt, IsNotEmpty, IsString } from 'class-validator';

/** The fields of a new saddle. */
export class CreateSaddleDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsInt()
  price: number;

  @IsInt()
  stock: number;
}
