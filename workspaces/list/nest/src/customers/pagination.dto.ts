import { ApiProperty } from '@nestjs/swagger';

/** How a list was cut: the paging the call used and the number of matching records. */
export class PaginationDto {
  @ApiProperty({ type: 'integer' })
  limit: number;

  @ApiProperty({ type: 'integer' })
  offset: number;

  @ApiProperty({ type: 'integer' })
  total: number;
}
