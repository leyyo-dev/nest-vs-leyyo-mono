import { Injectable } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';
import { constructed } from '../shop/constructions.ts';
import type { ShopStore } from './shop-store.ts';

/** Two levels below the handler: names the user of the running call from the CLS store. */
@Injectable()
export class AuditService {
  constructor(private readonly cls: ClsService<ShopStore>) {
    constructed('AuditService');
  }

  /** The user of the running call, or what reading it outside a call gives. */
  who(): string {
    try {
      return this.cls.get('user')?.sub ?? '(no user)';
    } catch (e) {
      return `(threw ${e instanceof Error ? e.name : typeof e})`;
    }
  }
}
