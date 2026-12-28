import { Inject, Input, Output, token } from '@leyyo/core';
import { Post } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from './leyyo/namespace.ts';
import { OrderDto } from './order.dto.ts';

/** Sends the e-mails of the shop; an interface, so it exists only for the compiler. */
interface Mailer {
  /** Sends a text to an address. */
  send(to: string, text: string): Promise<void>;
}

/**
 * The key of the mailer in the container: `@Inject` takes a value, so an interface cannot be the
 * key, and a type-only import of a class does not compile (TS1361). The mistake of this variant:
 * nothing provides it (`container.provide(MAILER, { useClass: SmtpMailer })` is missing).
 */
const MAILER = token<Mailer>(FQN.of('Mailer'));

/** Sends the receipt of an order (A1): the mailer is asked for by a key nobody provides. */
@Controller({ path: '/receipts' })
@Public()
export class ReceiptsController {
  @Inject(MAILER)
  private accessor _mailer!: Mailer;

  /** Sends the receipt of an order to its customer. */
  @Post()
  @Input(OrderDto)
  @Output('undefined')
  async send(order: OrderDto): Promise<void> {
    await this._mailer.send(order.customerId, `Your order ${order.id}`);
  }
}
