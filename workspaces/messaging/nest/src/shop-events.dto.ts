import { IsInt, IsString } from 'class-validator';

/** The event of a placed order. */
export class OrderPlacedDto {
  @IsString() orderId: string;
  @IsString() bikeId: string;
  @IsInt() quantity: number;
}

/** The event of a counted shelf. */
export class ShelfCountedDto {
  @IsString() countId: string;
  @IsString() shelf: string;
}

/** The event of a booked repair. */
export class RepairBookedDto {
  @IsString() repairId: string;
  @IsString() bikeId: string;
}
