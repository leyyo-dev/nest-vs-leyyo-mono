import { ApiProperty } from '@nestjs/swagger';
import { Expose } from 'class-transformer';
import { IsEmail, IsNotEmpty, IsString } from 'class-validator';

/** A customer as the shop shows it. */
export class CustomerDto {
  @ApiProperty() @Expose() @IsString() @IsNotEmpty() id: string;
  @ApiProperty() @Expose() @IsString() @IsNotEmpty() name: string;
  @ApiProperty({ format: 'email' }) @Expose() @IsEmail() email: string;
}
