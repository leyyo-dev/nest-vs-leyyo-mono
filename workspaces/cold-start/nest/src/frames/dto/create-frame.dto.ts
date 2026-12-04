import { IsInt, IsNotEmpty, IsString } from 'class-validator';

/** The fields of a new frame. */
export class CreateFrameDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsInt()
  price: number;

  @IsInt()
  stock: number;
}
