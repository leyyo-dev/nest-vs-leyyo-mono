import { IsInt, IsNotEmpty, IsString } from 'class-validator';

/** `POST /rentals`. */
export class CreateRentalDto {
  @IsString()
  @IsNotEmpty()
  customer: string;

  @IsInt()
  bikeId: number;
}
