import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsArray, ValidateNested } from 'class-validator';
import { PaginationDto } from './pagination.dto.ts';

/**
 * The page as TypeScript writes it, one generic class: the decorators cannot name `T`, so there is
 * no `@Type` for the items and no `@ApiProperty` that could give their type (the documentation's
 * generic class leaves the property undocumented too).
 */
export class GenericPageDto<T> {
  @IsArray()
  @ValidateNested({ each: true })
  items: T[];

  @ApiProperty({ type: PaginationDto })
  @ValidateNested()
  @Type(() => PaginationDto)
  pagination: PaginationDto;
}
