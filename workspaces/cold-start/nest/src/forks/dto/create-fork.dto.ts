import { IsInt, IsNotEmpty, IsString } from 'class-validator';

/** The fields of a new fork. */
export class CreateForkDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsInt()
  price: number;

  @IsInt()
  stock: number;
}
