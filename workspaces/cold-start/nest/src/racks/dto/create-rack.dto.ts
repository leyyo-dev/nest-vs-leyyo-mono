import { IsInt, IsNotEmpty, IsString } from 'class-validator';

/** The fields of a new rack. */
export class CreateRackDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsInt()
  price: number;

  @IsInt()
  stock: number;
}
