import { ApiProperty, ApiSchema } from '@nestjs/swagger';
import { IsInt, IsNotEmpty, IsString } from 'class-validator';

/** Where a parcel is brought: the address with the floor of the flat. */
@ApiSchema({ name: 'ShippingAddress' })
export class Address {
  @ApiProperty() @IsString() @IsNotEmpty() street: string;
  @ApiProperty() @IsString() @IsNotEmpty() city: string;
  @ApiProperty() @IsInt() floor: number;
}
