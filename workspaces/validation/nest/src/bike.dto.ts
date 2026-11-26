import { Type } from 'class-transformer';
import { IsBoolean, IsOptional } from 'class-validator';

/** The filters of `GET /bikes`, from the query: `?inStock=false&isElectric=true`. */
export class BikeQuery {
  // The usual answer to "my query boolean is a string": convert it with @Type(() => Boolean).
  @IsOptional() @Type(() => Boolean) @IsBoolean() inStock?: boolean;
  // Left as most DTOs are written: no conversion.
  @IsOptional() @IsBoolean() isElectric?: boolean;
}
