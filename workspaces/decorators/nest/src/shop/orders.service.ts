import { Injectable } from '@nestjs/common';
import { AdminOnly } from '../decorators/admin-only.decorator.ts';
import { Audited } from '../decorators/audited.decorator.ts';
import { Export } from '../decorators/export.decorator.ts';
import { Report } from '../decorators/report.decorator.ts';

/** The orders of the web shop. */
@Injectable()
@Audited()
export class OrdersService {
  /** What was sold today, in cents. */
  @Report({ kind: 'daily' })
  dailySales(): number {
    return 239_700;
  }

  /** The orders as a file. */
  @Export({ format: 'csv' })
  ordersFile(): string {
    return 'id,totalCents\no-1,79900\no-2,159800';
  }

  /** Cancels every open order. */
  @AdminOnly()
  cancelAll(): number {
    return 0;
  }
}
