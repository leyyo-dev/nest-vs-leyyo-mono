import { ApiProperty } from '@nestjs/swagger';

/** Where a customer lives. */
export class AddressDto {
  @ApiProperty()
  city: string;

  @ApiProperty()
  country: string;
}
