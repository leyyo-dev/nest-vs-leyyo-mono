import { IsEmail, IsInt, IsOptional, IsString } from 'class-validator';

/**
 * `PATCH /customers/:id`: what a customer may change of a profile. `creditCents` was added later,
 * to the DTO that already had the fields of the profile and not to the one of the admin.
 */
export class ProfilePatchDto {
  @IsOptional() @IsString() name?: string;
  @IsOptional() @IsEmail() email?: string;
  @IsOptional() @IsInt() creditCents?: number;
}
