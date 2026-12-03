import { IsInt, IsString } from 'class-validator';

/** A placed order: the body of `POST /orders`, the event and the data of the receipt job. */
export class OrderPlacedDto {
  @IsString() orderId: string;
  @IsInt() bikeId: number;
  @IsInt() quantity: number;
}
