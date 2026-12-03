import { Expose } from 'class-transformer';

/** A bike as the shop shows it, every field marked for the serializer. */
export class ExposedBikeDto {
  @Expose()
  id: string;
  @Expose()
  name: string;
  @Expose()
  priceCents: number;
}
