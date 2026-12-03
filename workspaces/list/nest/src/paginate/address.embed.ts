import { ApiProperty } from '@nestjs/swagger';
import { Column } from 'typeorm';

/** Where a customer lives: two columns of the customer's table. */
export class AddressEmbed {
  @ApiProperty()
  @Column('text')
  city: string;

  @ApiProperty()
  @Column('text')
  country: string;
}
