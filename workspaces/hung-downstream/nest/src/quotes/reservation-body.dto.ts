import { IsString } from 'class-validator';

/** `POST /reservations/...`: the article to reserve. */
export class ReservationBodyDto {
  @IsString()
  sku: string;
}
