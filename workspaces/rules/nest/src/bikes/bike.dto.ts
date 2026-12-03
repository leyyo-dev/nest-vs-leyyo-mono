import { Exclude, Expose } from 'class-transformer';
import { IsInt, IsString } from 'class-validator';

/** A bike as the shop shows it: only the exposed fields leave. */
@Exclude()
export class BikeDto {
  @Expose()
  id: string;
  @Expose()
  model: string;
  @Expose()
  priceCents: number;
}

/** `POST /bikes`. */
export class NewBikeDto {
  @IsString()
  model: string;
  @IsInt()
  priceCents: number;
}
