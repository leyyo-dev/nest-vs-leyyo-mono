import { randomUUID } from 'node:crypto';
import { Post } from '@leyyo/common-http';
import { Inject, Input, Output } from '@leyyo/core';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { CustomerStore } from './customer-store.ts';
import { CustomerDto, NewCustomerInput, WelcomeMailInput } from './customer.dto.ts';
import { WelcomeMailDispatcher } from './welcome-mail.dispatcher.ts';

/**
 * The sign-up as it was written before the outbox of `@leyyo/queue` 2.0.67: the customer is written,
 * then the job is added to the queue, two writes on two connections.
 */
@Controller({ path: '/customers' })
@Public()
export class DirectCustomersController {
  @Inject(CustomerStore)
  private accessor _customers!: CustomerStore;
  @Inject(WelcomeMailDispatcher)
  private accessor _mails!: WelcomeMailDispatcher;

  /** Writes the customer and adds the welcome e-mail to the queue; the mail follows from there. */
  @Post()
  @Input(NewCustomerInput)
  @Output(CustomerDto)
  async add(input: NewCustomerInput): Promise<{ id: string }> {
    const id = randomUUID();
    await this._customers.add(id, input);
    const mail = new WelcomeMailInput();
    mail.customerId = id;
    mail.email = input.email;
    mail.name = input.name;
    mail.language = input.language;
    await this._mails.sendWelcome(mail);
    return { id };
  }
}
