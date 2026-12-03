import { IsInt } from 'class-validator';

/** A new price for a bike. */
export class DeskPriceDto {
  @IsInt()
  price: number;
}
