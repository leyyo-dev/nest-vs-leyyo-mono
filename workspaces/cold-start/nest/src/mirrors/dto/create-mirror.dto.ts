import { IsInt, IsNotEmpty, IsString } from 'class-validator';

/** The fields of a new mirror. */
export class CreateMirrorDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsInt()
  price: number;

  @IsInt()
  stock: number;
}
