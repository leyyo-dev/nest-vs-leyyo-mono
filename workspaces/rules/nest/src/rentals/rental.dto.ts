import { Exclude, Expose } from 'class-transformer';
import { IsInt, IsString } from 'class-validator';

/** A rental as the shop shows it: only the exposed fields leave. */
@Exclude()
export class RentalDto {
  @Expose()
  id: string;
  @Expose()
  bikeId: string;
  @Expose()
  customerId: string;
  @Expose()
  days: number;
}

/** `POST /rentals`. */
export class NewRentalDto {
  @IsString()
  bikeId: string;
  @IsString()
  customerId: string;
  @IsInt()
  days: number;
}
