import { Body, Controller, Module, Post } from '@nestjs/common';
import { SmtpMailer, type Mailer } from './smtp-mailer.ts';

/** Sends the receipt of an order (A1): the mailer is asked for by its interface. */
@Controller('receipts')
class InterfaceReceiptsController {
  // An interface is gone at runtime; the metadata records `Object`.
  constructor(private readonly _mailer: Mailer) {}

  /** Sends the receipt of an order to its customer. */
  @Post()
  async send(@Body() order: { id: string; customerId: string }): Promise<void> {
    await this._mailer.send(order.customerId, `Your order ${order.id}`);
  }
}

/** The receipts, with the mailer provided by its class. */
@Module({ controllers: [InterfaceReceiptsController], providers: [SmtpMailer] })
export class InterfaceReceiptsModule {}
