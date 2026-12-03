import { AuditContext } from '@nest-toolbox/typeorm-audit-log';
import { Injectable, type ExecutionContext } from '@nestjs/common';
import { AuthGuard } from '../shop/auth.guard.ts';
import type { ShopRequest } from '../shop/shop-user.ts';

/**
 * The guard of the authentication chapter, which also names the user to the audit context: the
 * middleware of the package opens the context before any guard has verified a token.
 */
@Injectable()
export class AuditAuthGuard extends AuthGuard {
  /** Verifies the token as the guard of the chapter, then names the user for the call. */
  override async canActivate(context: ExecutionContext): Promise<boolean> {
    const isAllowed = await super.canActivate(context);
    const { user } = context.switchToHttp().getRequest<ShopRequest>();
    if (user) {
      AuditContext.set({ userId: user.sub });
    }
    return isAllowed;
  }
}
