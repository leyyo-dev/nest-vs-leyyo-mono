import { Injectable } from '@nestjs/common';
import { Export } from '../decorators/export.decorator.ts';
import { Report } from '../decorators/report.decorator.ts';

/** The invoices of the web shop; the mistake: one method is said to be a report and an export. */
@Injectable()
export class InvoicesService {
  /** The invoices of the month. */
  @Report({ kind: 'monthly' })
  @Export({ format: 'csv' })
  monthlyInvoices(): string {
    return 'id,totalCents\ni-1,79900';
  }
}
