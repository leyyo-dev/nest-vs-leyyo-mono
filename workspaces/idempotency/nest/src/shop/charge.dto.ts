import { IsInt, IsString, Min } from 'class-validator';

/** What a customer pays for: an order and its amount in cents. */
export class ChargeDto {
  @IsString()
  orderId: string;

  @IsInt()
  @Min(1)
  amountCents: number;
}
