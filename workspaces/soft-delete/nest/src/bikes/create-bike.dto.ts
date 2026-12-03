import { IsInt, IsNotEmpty, IsString } from 'class-validator';

/** `POST /bikes`. */
export class CreateBikeDto {
  @IsString()
  @IsNotEmpty()
  sku: string;

  @IsString()
  @IsNotEmpty()
  model: string;

  @IsInt()
  price: number;
}
