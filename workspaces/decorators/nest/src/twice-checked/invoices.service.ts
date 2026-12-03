import { Injectable } from '@nestjs/common';
import { CheckedReport } from '../checked/checked-back-office.ts';

/** The invoices of the web shop; the mistake of `twice`, with the checked decorator. */
@Injectable()
export class InvoicesService {
  /** The invoices of the month. */
  @CheckedReport({ kind: 'daily' })
  @CheckedReport({ kind: 'monthly' })
  monthlyInvoices(): number {
    return 3;
  }
}
