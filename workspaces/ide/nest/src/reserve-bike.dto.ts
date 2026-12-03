import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsArray, IsInt, IsNotEmpty, IsString, ValidateNested } from 'class-validator';
import { ExtraDto } from './extra.dto.ts';

/** Bikes to hold back for a customer, with the extras. */
export class ReserveBikeDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  customerId: string;

  @ApiProperty()
  @IsInt()
  quantity: number;

  @ApiProperty({ type: [ExtraDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ExtraDto)
  extras: ExtraDto[];
}
