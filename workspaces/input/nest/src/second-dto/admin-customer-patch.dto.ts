import { IsIn, IsOptional } from 'class-validator';
import { ProfilePatchDto } from './profile-patch.dto.ts';

/** `PATCH /admin/customers/:id`: what an admin may change, `role` too. */
export class AdminCustomerPatchDto extends ProfilePatchDto {
  @IsOptional() @IsIn(['customer', 'admin']) role?: 'customer' | 'admin';
}
