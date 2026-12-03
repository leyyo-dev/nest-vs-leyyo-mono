import { IsEmail, IsInt, IsString } from 'class-validator';

/** `POST /bikes`: a new bike. */
export class NewBikeDto {
  @IsString()
  model: string;

  @IsInt()
  price: number;

  @IsString()
  frameNo: string;

  @IsEmail()
  ownerEmail: string;
}
