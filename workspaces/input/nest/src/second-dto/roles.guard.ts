import { Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { CallerRequest } from '../shop/token.guard.ts';
import { Roles } from './roles.decorator.ts';

/** The roles guard of the documentation's authorization chapter: 403 without one of the roles. */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly _reflector: Reflector) {}

  /** Lets the call through when the route asks for no role or the caller has one of them. */
  canActivate(context: ExecutionContext): boolean {
    // The type of `get` leaves out that a route may carry no roles.
    const roles = this._reflector.get(Roles, context.getHandler()) as string[] | undefined;
    if (roles === undefined) {
      return true;
    }
    return roles.includes(context.switchToHttp().getRequest<CallerRequest>().user.role);
  }
}
