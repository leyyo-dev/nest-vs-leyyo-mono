import { ApiProperty } from '@nestjs/swagger';
import { IsIn } from 'class-validator';
import { FILTER_FIELD_NAMES } from './filter-fields.ts';

/** One field a list is sorted by. */
export class FilterOrderDto {
  @ApiProperty({ enum: FILTER_FIELD_NAMES })
  @IsIn(FILTER_FIELD_NAMES)
  name: string;

  @ApiProperty({ enum: ['asc', 'desc'] })
  @IsIn(['asc', 'desc'])
  direction: string;
}
