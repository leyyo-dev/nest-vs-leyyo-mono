import { ApiProperty } from '@nestjs/swagger';
import { IsString } from 'class-validator';

/** One field a list is sorted by, as first written: any field name. */
export class FilterOrderDto {
  @ApiProperty()
  @IsString()
  name: string;

  @ApiProperty()
  @IsString()
  direction: string;
}
