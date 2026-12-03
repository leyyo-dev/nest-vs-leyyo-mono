import { Injectable } from '@nestjs/common';
import { I18nService } from '@nestjs/i18n';
import type { Mailable, MailRenderContext, MailTemplateContent } from '@nestjs/mail';
import type { Customer } from '../customers/customer.entity.ts';

/** The welcome e-mail: its texts from `assets/i18n/{locale}/mail.json`, its body from `welcome.html`. */
@Injectable()
export class WelcomeMail implements Mailable<Customer> {
  constructor(private readonly i18n: I18nService) {}

  /** The subject and the values of the template, in the customer's language. */
  render({ name }: Customer, { locale }: MailRenderContext): MailTemplateContent {
    const text = (key: string): string =>
      this.i18n.t(key, { ...(locale === undefined ? {} : { locale }), args: { name } });
    return {
      subject: text('mail.subject'),
      template: 'welcome',
      context: {
        greeting: text('mail.greeting'),
        body: text('mail.body'),
        footer: text('mail.footer'),
      },
    };
  }
}
