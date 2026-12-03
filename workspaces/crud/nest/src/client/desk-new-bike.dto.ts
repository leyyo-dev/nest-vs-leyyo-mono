import { IsInt, IsNotEmpty, IsString } from 'class-validator';

/** What the desk takes for a new bike. */
export class DeskNewBikeDto {
  @IsString()
  @IsNotEmpty()
  model: string;

  @IsInt()
  price: number;
}
