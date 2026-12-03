import { Injectable, type ExecutionContext } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ClsService } from 'nestjs-cls';
import { AuthGuard } from '../shop/auth.guard.ts';
import type { ShopRequest } from '../shop/shop-request.ts';
import type { ShopStore } from './shop-store.ts';

/** The guard of the authentication chapter, which also puts the caller into the CLS store. */
@Injectable()
export class ClsAuthGuard extends AuthGuard {
  constructor(
    jwtService: JwtService,
    private readonly cls: ClsService<ShopStore>,
  ) {
    super(jwtService);
  }

  /** Verifies the token as the guard of the chapter, then keeps the caller for the call. */
  override async canActivate(context: ExecutionContext): Promise<boolean> {
    const isAllowed = await super.canActivate(context);
    this.cls.set('caller', context.switchToHttp().getRequest<ShopRequest>().user?.sub);
    return isAllowed;
  }
}
