import { IsInt, IsNotEmpty, IsString } from 'class-validator';

/** The fields of a new kickstand. */
export class CreateKickstandDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsInt()
  price: number;

  @IsInt()
  stock: number;
}
