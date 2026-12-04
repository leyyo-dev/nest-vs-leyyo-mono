import { IsInt, IsNotEmpty, IsString } from 'class-validator';

/** The fields of a new grip. */
export class CreateGripDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsInt()
  price: number;

  @IsInt()
  stock: number;
}
