import { IsInt, Min } from 'class-validator';

/** `POST /ticker/bursts`: what the ticker makes, in the JSON body. */
export class BurstDto {
  @IsInt()
  @Min(1)
  count: number;
  @IsInt()
  @Min(0)
  bytes: number;
  @IsInt()
  @Min(0)
  everyMs: number;
}
