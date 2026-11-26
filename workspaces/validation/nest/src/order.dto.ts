import { IsArray, IsInt, IsString, Min } from 'class-validator';

/** A line of an order: a bike and how many. */
export class OrderLineDto {
  @IsString() bikeId: string;
  @IsInt() @Min(1) quantity: number;
}

/** `POST /orders`. */
export class NewOrderDto {
  @IsString() customerId: string;
  // The lines are typed and their class has rules, but without @ValidateNested() and
  // @Type(() => OrderLineDto) nothing checks them (A6).
  @IsArray() lines: OrderLineDto[];
}
