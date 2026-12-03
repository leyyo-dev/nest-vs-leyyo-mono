import { Injectable, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { ClsService } from 'nestjs-cls';
import { AuthGuard } from '../shop/auth.guard.ts';
import type { ShopRequest } from '../shop/shop-user.ts';
import type { ShopStore } from './shop-store.ts';

/** The guard of the authentication chapter, which also puts the user into the CLS store. */
@Injectable()
export class ClsAuthGuard extends AuthGuard {
  constructor(
    jwtService: JwtService,
    reflector: Reflector,
    private readonly cls: ClsService<ShopStore>,
  ) {
    super(jwtService, reflector);
  }

  /** Verifies the token as the guard of the chapter, then keeps the user for the call. */
  override async canActivate(context: ExecutionContext): Promise<boolean> {
    const isAllowed = await super.canActivate(context);
    const { user } = context.switchToHttp().getRequest<ShopRequest>();
    if (user) {
      this.cls.set('user', user);
    }
    return isAllowed;
  }
}
