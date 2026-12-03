import { Injectable } from '@nestjs/common';
import { CheckedExport, CheckedReport } from './checked-back-office.ts';

/** The invoices of the web shop, with the checked decorators used as meant. */
@Injectable()
export class InvoicesService {
  /** The invoices of the month. */
  @CheckedReport({ kind: 'monthly' })
  monthlyInvoices(): number {
    return 3;
  }

  /** The invoices as a file. */
  @CheckedExport({ format: 'csv' })
  invoicesFile(): string {
    return 'id,totalCents\ni-1,79900';
  }
}
