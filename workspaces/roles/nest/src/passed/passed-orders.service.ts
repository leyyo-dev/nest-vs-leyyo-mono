import { Injectable } from '@nestjs/common';
import type { ShopUser } from '../shop/shop-user.ts';
import { PassedAuditService } from './passed-audit.service.ts';

/** One level below the handler: takes the user and hands it on. */
@Injectable()
export class PassedOrdersService {
  constructor(private readonly audit: PassedAuditService) {}

  /** Whose orders these are. */
  mine(user: ShopUser): string {
    return this.audit.who(user);
  }
}
