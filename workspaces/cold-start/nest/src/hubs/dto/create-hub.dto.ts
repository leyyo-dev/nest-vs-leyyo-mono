import { IsInt, IsNotEmpty, IsString } from 'class-validator';

/** The fields of a new hub. */
export class CreateHubDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsInt()
  price: number;

  @IsInt()
  stock: number;
}
