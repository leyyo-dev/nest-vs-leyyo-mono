import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsArray, IsOptional, IsString } from 'class-validator';

/** One condition of a filter as first written: any field name, any operator. */
export class FilterConditionDto {
  @ApiProperty()
  @IsString()
  name: string;

  @ApiProperty()
  @IsString()
  op: string;

  @ApiPropertyOptional({ type: 'array', items: {} })
  @IsOptional()
  @IsArray()
  values?: unknown[];
}
