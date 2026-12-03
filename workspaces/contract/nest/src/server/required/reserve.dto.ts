import { IsInt, IsString } from 'class-validator';

/** Bikes to hold back for an order. */
export class ReserveDto {
  @IsString()
  bikeId: string;

  @IsInt()
  quantity: number;

  @IsString()
  branch: string;
}
