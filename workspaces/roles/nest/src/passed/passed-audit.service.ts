import { Injectable } from '@nestjs/common';
import type { ShopUser } from '../shop/shop-user.ts';

/** Two levels below the handler, with the user handed down as a parameter. */
@Injectable()
export class PassedAuditService {
  /** The user it was given. */
  who(user: ShopUser): string {
    return user.sub;
  }
}
