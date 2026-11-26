import { IsOptional, IsString } from 'class-validator';

/** `PATCH /customers/:id`: every field optional. */
export class CustomerPatchDto {
  @IsOptional() @IsString() nickname?: string;
}

/** `POST /customers`: a sign-up. */
export class NewCustomerDto {
  @IsString() givenName: string;
  @IsString() familyName: string;
  @IsString() email: string;
  @IsString() password: string;
}
