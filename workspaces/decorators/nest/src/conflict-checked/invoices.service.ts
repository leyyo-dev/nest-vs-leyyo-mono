import { Injectable } from '@nestjs/common';
import { CheckedExport, CheckedReport } from '../checked/checked-back-office.ts';

/** The invoices of the web shop; the mistake of `conflict`, with the checked decorators. */
@Injectable()
export class InvoicesService {
  /** The invoices of the month. */
  @CheckedReport({ kind: 'monthly' })
  @CheckedExport({ format: 'csv' })
  monthlyInvoices(): string {
    return 'id,totalCents\ni-1,79900';
  }
}
