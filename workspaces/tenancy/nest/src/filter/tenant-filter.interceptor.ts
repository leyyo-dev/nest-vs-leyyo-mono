import { EntityManager } from '@mikro-orm/core';
import {
  Injectable,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from '@nestjs/common';
import type { Observable } from 'rxjs';

/**
 * Gives the filter `tenant` its parameter for the call: the `Tenant-Id` header, a stand-in for
 * the claim of a token. `em` is the fork of the request (the request context of MikroORM).
 */
@Injectable()
export class TenantFilterInterceptor implements NestInterceptor {
  constructor(private readonly em: EntityManager) {}

  /** Sets the parameter of the filter before the handler runs. */
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest<{ headers: Record<string, string> }>();
    this.em.setFilterParams('tenant', { tenant: request.headers['tenant-id'] });
    return next.handle();
  }
}
