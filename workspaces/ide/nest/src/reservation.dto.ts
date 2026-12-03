import { ApiProperty } from '@nestjs/swagger';

/** Bikes held back, with what they cost. */
export class ReservationDto {
  @ApiProperty()
  bikeId: string;

  @ApiProperty()
  customerId: string;

  @ApiProperty()
  quantity: number;

  @ApiProperty()
  totalCents: number;

  @ApiProperty()
  currency: string;
}
