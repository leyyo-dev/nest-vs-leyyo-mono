import { ApiProperty } from '@nestjs/swagger';
import { AddressDto } from './address.dto.ts';

/** A customer of the shop, as the API answers it. */
export class CustomerDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  givenName: string;

  @ApiProperty()
  email: string;

  @ApiProperty()
  address: AddressDto;

  @ApiProperty({ type: 'integer' })
  points: number;

  @ApiProperty()
  isMember: boolean;

  @ApiProperty()
  joinedAt: string;
}
