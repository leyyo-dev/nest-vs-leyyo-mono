import { IsInt, IsString } from 'class-validator';

/** `POST /bikes`: what a shop may say about a new bike; the shop itself is not in it. */
export class NewBikeDto {
  @IsString()
  id: string;

  @IsString()
  model: string;

  @IsInt()
  price: number;
}
