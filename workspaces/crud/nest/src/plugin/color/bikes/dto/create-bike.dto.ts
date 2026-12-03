import { IsInt, IsNotEmpty, IsString } from 'class-validator';

/** The fields of a new bike. */
export class CreateBikeDto {
  @IsString()
  @IsNotEmpty()
  model: string;

  @IsInt()
  price: number;

  @IsString()
  @IsNotEmpty()
  color: string;
}
