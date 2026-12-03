import { IsEmail, IsString } from 'class-validator';

/** `POST /customers`: a new customer of a shop, with the number of the loyalty card it hands out. */
export class NewCustomerDto {
  @IsEmail()
  email: string;

  @IsString()
  phone: string;

  @IsString()
  shop: string;

  @IsString()
  cardNo: string;
}
