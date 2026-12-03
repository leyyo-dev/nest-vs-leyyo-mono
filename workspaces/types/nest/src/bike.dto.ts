import { ApiProperty } from '@nestjs/swagger';
import { Expose } from 'class-transformer';
import { IsInt, IsNotEmpty, IsString, Max, Min } from 'class-validator';

/** A bike as the shop shows it. */
export class BikeDto {
  @ApiProperty() @Expose() @IsString() @IsNotEmpty() id: string;
  @ApiProperty() @Expose() @IsString() @IsNotEmpty() name: string;
  @ApiProperty({ minimum: 1, maximum: 30 }) @Expose() @IsInt() @Min(1) @Max(30) gears: number;
  @ApiProperty({ minimum: 0 }) @Expose() @IsInt() @Min(0) priceCents: number;
}
