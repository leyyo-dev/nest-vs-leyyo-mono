import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsArray, IsOptional, IsString, ValidateNested } from 'class-validator';
import { FilterConditionDto } from './filter-condition.dto.ts';
import { FilterOrderDto } from './filter-order.dto.ts';

/** The body of `POST /customers/filter`: the search, the conditions (joined with AND) and the sort. */
export class FilterDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  query?: string;

  @ApiPropertyOptional({ type: [FilterConditionDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => FilterConditionDto)
  where?: FilterConditionDto[];

  @ApiPropertyOptional({ type: [FilterOrderDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => FilterOrderDto)
  orderBy?: FilterOrderDto[];
}
