import { SetMetadata } from '@nestjs/common';

/** The metadata key of the roles of a route. */
export const ROLES_KEY = 'roles';
/** The roles a route asks for, as the "Authorization" page of the documentation writes it. */
export const Roles = (...roles: string[]): MethodDecorator & ClassDecorator =>
  SetMetadata(ROLES_KEY, roles);
