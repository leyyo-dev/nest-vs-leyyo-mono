import { IsInt } from 'class-validator';

/** `POST /later/swaps`: two bikes that swap their prices. */
export class SwapDto {
  @IsInt()
  first: number;

  @IsInt()
  second: number;
}
