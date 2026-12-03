import { IsInt, IsString } from 'class-validator';

/** `PUT /bikes/:id`: the whole bike as the client has it. */
export class BikeDto {
  @IsString()
  model: string;

  @IsInt()
  stock: number;

  @IsInt()
  price: number;
}
