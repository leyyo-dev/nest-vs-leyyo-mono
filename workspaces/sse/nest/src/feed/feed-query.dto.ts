import { Type } from 'class-transformer';
import { IsInt, IsString, Min } from 'class-validator';

/** `GET /feed/ticks`: the feed a scenario asks for, in the query. */
export class FeedQueryDto {
  /** The name its record is kept under. */
  @IsString()
  run: string;
  /** How many events the feed has. */
  @Type(() => Number)
  @IsInt()
  @Min(0)
  count: number;
  /** The length of the text of one event. */
  @Type(() => Number)
  @IsInt()
  @Min(0)
  bytes: number;
  /** The wait before each event. */
  @Type(() => Number)
  @IsInt()
  @Min(0)
  everyMs: number;
}
