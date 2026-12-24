import { SetMetadata } from '@nestjs/common';
import type { Role } from '../shop/role.enum.ts';

/** The metadata key of `@Roles()`. */
export const ROLES_KEY = 'roles';
/** The roles a route asks for; `RolesGuard` reads them. */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);
