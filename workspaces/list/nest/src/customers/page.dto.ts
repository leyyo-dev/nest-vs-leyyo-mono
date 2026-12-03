import { ApiProperty } from '@nestjs/swagger';
import { PaginationDto } from './pagination.dto.ts';

/** A list answer: its records in `items`, how the list was cut in `pagination`. */
export class PageDto<T> {
  items: T[];

  @ApiProperty()
  pagination: PaginationDto;
}
