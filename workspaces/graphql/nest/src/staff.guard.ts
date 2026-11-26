import { Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import { GqlExecutionContext } from '@nestjs/graphql';
import type { IncomingMessage } from 'node:http';

/**
 * The roles guard of the documentation's GraphQL chapter: the request comes from the GraphQL
 * context; only the staff token passes.
 */
@Injectable()
export class StaffGuard implements CanActivate {
  /** Lets only the staff through. */
  canActivate(context: ExecutionContext): boolean {
    const request = GqlExecutionContext.create(context).getContext<{ req: IncomingMessage }>().req;
    return request.headers.authorization === 'Bearer staff-token';
  }
}
