import { IsInt, IsNotEmpty, IsString } from 'class-validator';

/** The fields of a new display. */
export class CreateDisplayDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsInt()
  price: number;

  @IsInt()
  stock: number;
}
