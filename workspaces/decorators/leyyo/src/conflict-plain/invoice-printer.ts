import { Export } from '../decorators/export.ts';
import { Report } from '../decorators/report.ts';

/** Prints invoices; a plain class with no decorator of its own, and the mistake of `conflict`. */
export class InvoicePrinter {
  /** The invoices of the month. */
  @Report({ kind: 'monthly' })
  @Export({ format: 'csv' })
  monthlyInvoices(): string {
    return 'id,totalCents\ni-1,79900';
  }
}
