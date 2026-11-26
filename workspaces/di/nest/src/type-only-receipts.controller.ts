import { Body, Controller, Post } from '@nestjs/common';
// A type-only import, as `consistent-type-imports` or an editor writes it when a class is used
// only as a type in its file; the metadata then records `Object`, not the class.
import type { SmtpMailer } from './smtp-mailer.ts';

/** Sends the receipt of an order (A1): the mailer's class is imported as a type only. */
@Controller('receipts')
export class TypeOnlyReceiptsController {
  constructor(private readonly _mailer: SmtpMailer) {}

  /** Sends the receipt of an order to its customer. */
  @Post()
  async send(@Body() order: { id: string; customerId: string }): Promise<void> {
    await this._mailer.send(order.customerId, `Your order ${order.id}`);
  }
}
