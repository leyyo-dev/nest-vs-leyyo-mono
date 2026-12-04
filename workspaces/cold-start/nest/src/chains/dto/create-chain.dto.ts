import { IsInt, IsNotEmpty, IsString } from 'class-validator';

/** The fields of a new chain. */
export class CreateChainDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsInt()
  price: number;

  @IsInt()
  stock: number;
}
