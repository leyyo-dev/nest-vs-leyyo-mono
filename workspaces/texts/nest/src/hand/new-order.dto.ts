import { IsEmail, IsInt, IsString, Min } from 'class-validator';

/** The body of `POST /orders`: a bike, how many of it, and where the receipt goes. */
export class NewOrderDto {
  @IsString()
  sku: string;

  @IsInt()
  @Min(1, { message: 'validation.min|$property|$constraint1' })
  quantity: number;

  @IsEmail({}, { message: 'validation.email|$property' })
  email: string;
}
