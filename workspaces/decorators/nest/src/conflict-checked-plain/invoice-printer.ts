import { CheckedExport, CheckedReport } from '../checked/checked-back-office.ts';

/** Prints invoices; a plain class, in no module, with the mistake of `conflict`. */
export class InvoicePrinter {
  /** The invoices of the month. */
  @CheckedReport({ kind: 'monthly' })
  @CheckedExport({ format: 'csv' })
  monthlyInvoices(): string {
    return 'id,totalCents\ni-1,79900';
  }
}
