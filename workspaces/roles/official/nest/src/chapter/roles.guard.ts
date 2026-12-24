import { Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Role } from '../shop/role.enum.ts';
import { ROLES_KEY } from './roles.decorator.ts';
import type { ShopRequest } from '../shop/shop-user.ts';

/** The guard of the authorization chapter: one of the route's roles must be among the user's. */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  /** Passes a route without `@Roles`; any other needs one of its roles on the user. */
  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<Role[] | undefined>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!requiredRoles) {
      return true;
    }
    // The chapter reads `user.roles` as it is: on a route without a user this line throws.
    const { user } = context.switchToHttp().getRequest<Required<ShopRequest>>();
    return requiredRoles.some((role) => user.roles?.includes(role));
  }
}
