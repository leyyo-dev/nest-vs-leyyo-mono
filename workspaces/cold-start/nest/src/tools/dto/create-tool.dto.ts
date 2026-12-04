import { IsInt, IsNotEmpty, IsString } from 'class-validator';

/** The fields of a new tool. */
export class CreateToolDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsInt()
  price: number;

  @IsInt()
  stock: number;
}
