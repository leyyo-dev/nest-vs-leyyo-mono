import { IsEmail } from 'class-validator';

/** `PATCH /customers/:id`: a new email of a customer. */
export class CustomerEmailDto {
  @IsEmail()
  email: string;
}
