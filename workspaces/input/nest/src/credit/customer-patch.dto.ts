import { IsEmail, IsIn, IsInt, IsOptional, IsString } from 'class-validator';

/**
 * `PATCH /customers/:id`: every field optional; `role` is here because an admin may change it.
 * `creditCents` was added later.
 */
export class CustomerPatchDto {
  @IsOptional() @IsString() name?: string;
  @IsOptional() @IsEmail() email?: string;
  @IsOptional() @IsIn(['customer', 'admin']) role?: 'customer' | 'admin';
  @IsOptional() @IsInt() creditCents?: number;
}
