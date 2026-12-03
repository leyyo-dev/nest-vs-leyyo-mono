import { IsEmail, IsOptional, IsString } from 'class-validator';

/** `PATCH /customers/:id`: what a customer may change of a profile. */
export class ProfilePatchDto {
  @IsOptional() @IsString() name?: string;
  @IsOptional() @IsEmail() email?: string;
}
