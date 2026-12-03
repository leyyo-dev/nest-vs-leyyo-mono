import { IsEmail, IsInt, IsString, Min } from 'class-validator';

/**
 * The body of `POST /orders`: a bike, how many of it, and where the receipt goes. No decorator
 * names a text: the pipe looks `validation.{constraint}` up by itself.
 */
export class NewOrderDto {
  @IsString()
  sku: string;

  @IsInt()
  @Min(1)
  quantity: number;

  @IsEmail()
  email: string;
}
