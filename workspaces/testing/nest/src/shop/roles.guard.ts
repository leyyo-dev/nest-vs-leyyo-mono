import { Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { TokenUser } from './auth.guard.ts';
import { ROLES_KEY } from './roles.decorator.ts';

/** The guard of the "Authorization" page of the documentation: one of the route's roles. */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  /** Lets a caller through who has one of the roles of the route. */
  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<string[] | undefined>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (requiredRoles === undefined) {
      return true;
    }
    const { user } = context.switchToHttp().getRequest<{ user?: TokenUser }>();
    return requiredRoles.some((r) => user?.roles.includes(r) === true);
  }
}
