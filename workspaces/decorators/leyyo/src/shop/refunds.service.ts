import { Injectable } from '@leyyo/core';
import { Audited } from '../decorators/audited.ts';
import { Report } from '../decorators/report.ts';
import { Roles } from '../decorators/roles.ts';

/** The refunds of the web shop. */
@Injectable()
@Audited()
@Roles('clerk', 'admin')
export class RefundsService {
  /** What was paid back this month, in cents. */
  @Report({ kind: 'monthly' })
  monthlyRefunds(): number {
    return 79_900;
  }
}
