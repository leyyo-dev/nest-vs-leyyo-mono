import { ApiProperty, ApiSchema } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

/** Where an invoice is sent: the address with the tax number of the customer. */
@ApiSchema({ name: 'BillingAddress' })
export class Address {
  @ApiProperty() @IsString() @IsNotEmpty() street: string;
  @ApiProperty() @IsString() @IsNotEmpty() city: string;
  @ApiProperty() @IsString() @IsNotEmpty() taxId: string;
}
