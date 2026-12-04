import { IsInt, IsNotEmpty, IsString } from 'class-validator';

/** The fields of a new spoke. */
export class CreateSpokeDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsInt()
  price: number;

  @IsInt()
  stock: number;
}
