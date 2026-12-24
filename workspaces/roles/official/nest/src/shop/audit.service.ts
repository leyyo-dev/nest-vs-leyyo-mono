import { Injectable } from '@nestjs/common';
import { AuthenticationContext } from '@nestjs/authentication';
import { constructed } from './constructions.ts';
import type { ShopUser } from './shop-user.ts';

/**
 * Two levels below the handler: names the user of the running call from `AuthenticationContext`
 * of `@nestjs/authentication`, which a singleton reads without the request.
 */
@Injectable()
export class AuditService {
  constructor(private readonly context: AuthenticationContext<ShopUser>) {
    constructed('AuditService');
  }

  /** The user of the running call. */
  who(): string {
    return this.context.user?.sub ?? '(no user)';
  }
}
