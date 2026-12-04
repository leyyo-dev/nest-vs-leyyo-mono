import { IsInt, IsNotEmpty, IsString } from 'class-validator';

/** The fields of a new lock. */
export class CreateLockDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsInt()
  price: number;

  @IsInt()
  stock: number;
}
