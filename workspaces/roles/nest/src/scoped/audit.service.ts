import { Inject, Injectable, Scope } from '@nestjs/common';
import { REQUEST } from '@nestjs/core';
import { constructed } from '../shop/constructions.ts';
import type { ShopRequest } from '../shop/shop-user.ts';

/**
 * Two levels below the handler: names the user of the running call from the injected request, as
 * "Request provider" of the injection scopes chapter shows. That makes it request-scoped.
 */
@Injectable({ scope: Scope.REQUEST })
export class AuditService {
  constructor(@Inject(REQUEST) private readonly request: ShopRequest) {
    constructed('AuditService');
  }

  /** The user of the running call. */
  who(): string {
    return this.request.user?.sub ?? '(no user)';
  }
}
