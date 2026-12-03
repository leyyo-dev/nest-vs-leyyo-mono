import { Injectable } from '@leyyo/core';
import { Report } from '../decorators/report.ts';

/** The invoices of the web shop; the mistake: `@Report` twice on one method. */
@Injectable()
export class InvoicesService {
  /** The invoices of the month. */
  @Report({ kind: 'daily' })
  @Report({ kind: 'monthly' })
  monthlyInvoices(): number {
    return 3;
  }
}
