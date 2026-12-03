import { ApiProperty } from '@nestjs/swagger';
import { Expose } from 'class-transformer';
import { IsInt, Min } from 'class-validator';

/** How a list was cut. */
export class PaginationDto {
  @ApiProperty() @Expose() @IsInt() @Min(0) limit: number;
  @ApiProperty() @Expose() @IsInt() @Min(0) offset: number;
  @ApiProperty() @Expose() @IsInt() @Min(0) total: number;
}
