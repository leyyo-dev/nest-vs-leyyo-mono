import { Type } from 'class-transformer';
import { IsInt, IsString, Length, Max, Min } from 'class-validator';

/** The text fields of the form of a photo: its caption and its place in the gallery of the bike. */
export class PhotoFormDto {
  @IsString()
  @Length(1, 80)
  caption: string;
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(20)
  position: number;
}
