import { Type } from 'class-transformer';
import { IsOptional, IsString, ValidateNested } from 'class-validator';

/** A part to fit on the bike, which may hold a part of its own. */
export class PartDto {
  @IsOptional() @IsString() name?: string;
  @IsOptional()
  @ValidateNested()
  @Type(() => PartDto)
  part?: PartDto;
}
