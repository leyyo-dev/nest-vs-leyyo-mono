import { Injectable } from '@nestjs/common';
import { MailError, Mailer } from '@nestjs/mail';
import {
  NonRetryableMessageError,
  OnOutboxMessage,
  type OutboxHandlerContext,
} from '@nestjs/outbox';
import type { EntityManager } from 'typeorm';
import type { Customer } from '../customers/customer.entity.ts';
import { WelcomeMail } from './welcome.mail.ts';

/** Sends the welcome e-mail of a sign-up; the outbox keeps the retries, not the mailer. */
@Injectable()
export class WelcomeEmailHandler {
  constructor(private readonly mailer: Mailer) {}

  /** Sends the mail once per message; a permanent refusal is not tried again. */
  @OnOutboxMessage('customer.signed-up', { consumer: 'welcome-email' })
  async sendWelcome(customer: Customer, ctx: OutboxHandlerContext<EntityManager>): Promise<void> {
    try {
      await this.mailer.send(WelcomeMail, {
        to: { name: customer.name, address: customer.email },
        data: customer,
        locale: customer.language,
        idempotencyKey: ctx.message.id,
        signal: ctx.signal,
        retry: false,
      });
    } catch (error) {
      if (error instanceof MailError && error.permanent) {
        throw new NonRetryableMessageError(error.message, { cause: error });
      }
      throw error;
    }
  }
}
