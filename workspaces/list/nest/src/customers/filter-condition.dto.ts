import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsArray, IsIn, IsOptional } from 'class-validator';
import { FILTER_FIELD_NAMES, FILTER_OPS } from './filter-fields.ts';

/** One condition of a filter: a field, an operator and its values. */
export class FilterConditionDto {
  @ApiProperty({ enum: FILTER_FIELD_NAMES })
  @IsIn(FILTER_FIELD_NAMES)
  name: string;

  @ApiProperty({ enum: FILTER_OPS })
  @IsIn(FILTER_OPS)
  op: string;

  @ApiPropertyOptional({ type: 'array', items: {} })
  @IsOptional()
  @IsArray()
  values?: unknown[];
}
