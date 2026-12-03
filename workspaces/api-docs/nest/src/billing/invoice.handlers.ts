import { Controller, Logger } from '@nestjs/common';
import { EventPattern, Payload } from '@nestjs/microservices';
import { InvoiceIssued } from './invoice-issued.dto.ts';

/** Reads the events of the invoices. */
@Controller()
export class InvoiceHandlers {
  private readonly _logger = new Logger(InvoiceHandlers.name);

  /** Handles an issued invoice. */
  @EventPattern('shop.invoice-issued')
  issued(@Payload() data: InvoiceIssued): void {
    this._logger.log(`shop.invoice-issued: ${data.invoiceId}`);
  }
}
