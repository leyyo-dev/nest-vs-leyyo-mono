import { Injectable } from '@nestjs/common';
import { Audited } from '../decorators/audited.decorator.ts';
import { Report } from '../decorators/report.decorator.ts';
import { Roles } from '../decorators/roles.decorator.ts';

/** The refunds of the web shop. */
@Injectable()
@Audited()
@Roles(['clerk', 'admin'])
export class RefundsService {
  /** What was paid back this month, in cents. */
  @Report({ kind: 'monthly' })
  monthlyRefunds(): number {
    return 79_900;
  }
}
