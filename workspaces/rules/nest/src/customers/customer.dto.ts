import { Exclude, Expose } from 'class-transformer';
import { IsEmail, IsString } from 'class-validator';

/** A customer as the shop shows it: only the exposed fields leave. */
@Exclude()
export class CustomerDto {
  @Expose()
  id: string;
  @Expose()
  givenName: string;
  @Expose()
  email: string;
}

/** `POST /customers`. */
export class NewCustomerDto {
  @IsString()
  givenName: string;
  @IsEmail()
  email: string;
}
