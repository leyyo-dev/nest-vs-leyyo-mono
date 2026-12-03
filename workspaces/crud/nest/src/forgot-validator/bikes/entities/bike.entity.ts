import { ApiProperty } from '@nestjs/swagger';

/** A bike of the shop, as the API answers it and the shop keeps it. */
export class Bike {
  @ApiProperty()
  id: string;

  @ApiProperty()
  model: string;

  @ApiProperty()
  price: number;

  @ApiProperty()
  color: string;
}
