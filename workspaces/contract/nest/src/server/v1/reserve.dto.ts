import { IsInt, IsOptional, IsString } from 'class-validator';

/** Bikes to hold back for an order. */
export class ReserveDto {
  @IsString()
  bikeId: string;

  @IsInt()
  quantity: number;

  @IsOptional()
  @IsString()
  branch?: string;
}
