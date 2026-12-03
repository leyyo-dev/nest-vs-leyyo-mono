import { IsEmail, IsNotEmpty, IsString } from 'class-validator';

/** Who signs up: the address, the name the mail greets and the language it is written in. */
export class NewCustomerDto {
  @IsEmail()
  email: string;

  @IsString()
  @IsNotEmpty()
  name: string;

  @IsString()
  @IsNotEmpty()
  language: string;
}
