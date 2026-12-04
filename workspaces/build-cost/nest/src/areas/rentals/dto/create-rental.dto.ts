import { IsInt, IsNotEmpty, IsString } from 'class-validator';

/** The fields of a new rental. */
export class CreateRentalDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsInt()
  price: number;
}
