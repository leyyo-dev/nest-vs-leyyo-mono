import { randomUUID } from 'node:crypto';
import { Post } from '@leyyo/common-http';
import { Inject, Input, Output } from '@leyyo/core';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { InjectSql, type SqlBase } from '@leyyo/sql';
import { CustomerStore } from './customer-store.ts';
import { CustomerDto, NewCustomerInput, WelcomeMailInput } from './customer.dto.ts';
import { WelcomeMailDispatcher } from './welcome-mail.dispatcher.ts';

/** The sign-up of the shop. */
@Controller({ path: '/customers' })
@Public()
export class CustomersController {
  @Inject(CustomerStore)
  private accessor _customers!: CustomerStore;
  @Inject(WelcomeMailDispatcher)
  private accessor _mails!: WelcomeMailDispatcher;
  @InjectSql()
  private accessor _db!: SqlBase;

  /**
   * Writes the customer and the job of the welcome e-mail in one transaction: the job waits in the
   * outbox the entry attaches (`OutboxSql` of `@leyyo/outbox-sql`) and its relay adds it to the queue.
   */
  @Post()
  @Input(NewCustomerInput)
  @Output(CustomerDto)
  async add(input: NewCustomerInput): Promise<{ id: string }> {
    const id = randomUUID();
    const mail = new WelcomeMailInput();
    mail.customerId = id;
    mail.email = input.email;
    mail.name = input.name;
    mail.language = input.language;
    await this._db.transaction(async (tx) => {
      await this._customers.add(id, input);
      await this._mails.sendWelcome(mail, { tx });
    });
    return { id };
  }
}
