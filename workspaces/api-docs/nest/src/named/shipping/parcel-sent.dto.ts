import { Type } from 'class-transformer';
import { IsNotEmpty, IsString, ValidateNested } from 'class-validator';
import { Address } from './address.dto.ts';

/** The event of a sent parcel, with the address it is brought to. */
export class ParcelSent {
  @IsString() @IsNotEmpty() parcelId: string;
  @ValidateNested() @Type(() => Address) address: Address;
}
