import { IsInt, IsString } from 'class-validator';

/** `POST /desk/reservations`. */
export class DeskReserveDto {
  @IsString()
  bikeId: string;

  @IsInt()
  quantity: number;
}
